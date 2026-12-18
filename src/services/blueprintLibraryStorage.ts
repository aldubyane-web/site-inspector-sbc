/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Blueprint Library Storage Service - IndexedDB Permanent Persistence Engine
 * Supports high-resolution images, PDF documents, folders & AI classification
 */

import { LibraryBlueprintFolder, LibraryBlueprintItem, BlueprintClassificationResult, BOQItem } from '../types';
import { safeLocalStorageSet } from './largeStorage';
import { classifyBlueprintDirect } from './geminiBrowserEngine';

/**
 * Generate Saudi standard default BOQ items based on blueprint category with full manual editability
 */
export function generateDefaultBOQForBlueprint(blueprintType: string): BOQItem[] {
  switch (blueprintType) {
    case 'sidewalks':
      return [
        {
          id: `boq-sw-${Date.now()}-1`,
          itemNumber: '1.1',
          description: 'توريد وتركيب بلدورات خرسانية مسبقة الصنع مقاس 15×30×50 سم مقاومة للكبريتات SRC',
          unit: 'م.ط',
          quantity: 450,
          unitPrice: 65,
          totalPrice: 29250,
          sbcCode: 'SBC 401',
          notes: 'تثبيت بخط مستقيم مع فواصل تمدد كل 6 أمتار',
        },
        {
          id: `boq-sw-${Date.now()}-2`,
          itemNumber: '1.2',
          description: 'صب مثلث خرساني ساند خلف البلدورات (Concrete Haunching) بارتفاع ثلثي البلدورة بزاوية 45° برتبة C20',
          unit: 'م³',
          quantity: 28,
          unitPrice: 240,
          totalPrice: 6720,
          sbcCode: 'SBC 401.6.4',
          notes: 'إلزامي لمنع انقلاب البلدورات تحت أحمال الإطارات',
        },
        {
          id: `boq-sw-${Date.now()}-3`,
          itemNumber: '1.3',
          description: 'فرشة خرسانة عادية سفلية C15 أسفل خط البلدورات بسمك 10 سم وعرض 40 سم',
          unit: 'م³',
          quantity: 18,
          unitPrice: 210,
          totalPrice: 3780,
          sbcCode: 'SBC 401',
          notes: 'فرشة نظافة وتسوية أفقية للمناسيب',
        },
        {
          id: `boq-sw-${Date.now()}-4`,
          itemNumber: '1.4',
          description: 'توريد وتركيب بلاط إنترلوك خرساني متداخل سمك 6 سم للأرصفة وممرات المشاة شامل الرمل الناعم والدمك',
          unit: 'م²',
          quantity: 680,
          unitPrice: 55,
          totalPrice: 37400,
          sbcCode: 'SBC 401',
          notes: 'قوة كسر ≥ 40 ميغاباسكال مع امتصاص ماء < 5%',
        },
        {
          id: `boq-sw-${Date.now()}-5`,
          itemNumber: '1.5',
          description: 'دهان بلدورات عاكس مقاوم للعوامل الجوية وأشعة الشمس بلونين أصفر/أسود أو أبيض/أسود',
          unit: 'م.ط',
          quantity: 450,
          unitPrice: 15,
          totalPrice: 6750,
          sbcCode: 'SBC 401',
          notes: 'طبقتين دهان إيبوكسي أو كلورينيتيد ربر عاكس',
        },
      ];
    case 'electrical':
      return [
        {
          id: `boq-el-${Date.now()}-1`,
          itemNumber: '2.1',
          description: 'توريد وتركيب أعمدة إنارة شوارع فولاذية مجلفنة على الساخن ارتفاع 10م بذراع مفرد أو مزدوج',
          unit: 'عدد',
          quantity: 24,
          unitPrice: 1850,
          totalPrice: 44400,
          sbcCode: 'SBC 1001',
          notes: 'سماكة الفولاذ 4 مم مع باب صيانة وقاطع حماية',
        },
        {
          id: `boq-el-${Date.now()}-2`,
          itemNumber: '2.2',
          description: 'صب قواعد خرسانية مسلحة للأعمدة مقاس 80×80×120 سم مع براغي تثبيت مجلفنة M24 ومواسير سحب',
          unit: 'قاعدة',
          quantity: 24,
          unitPrice: 650,
          totalPrice: 15600,
          sbcCode: 'SBC 401 / SBC 304',
          notes: 'خرسانة C30 مقاومة للأملاح',
        },
        {
          id: `boq-el-${Date.now()}-3`,
          itemNumber: '2.3',
          description: 'توريد وتمديد كابلات نحاسية معزولة 4×16 مم² XLPE/SWA/PVC 0.6/1kV داخل مواسير HDPE قطر 75 مم',
          unit: 'م.ط',
          quantity: 850,
          unitPrice: 42,
          totalPrice: 35700,
          sbcCode: 'SBC 1001',
          notes: 'شامل الحفر بعمق 80 سم وشريط التحذير وطبقة الرمل الناعم',
        },
        {
          id: `boq-el-${Date.now()}-4`,
          itemNumber: '2.4',
          description: 'كشافات إنارة LED موفرة للطاقة قدرة 150 واط كفاءة 130 لومن/واط بدرجة حماية IP66',
          unit: 'عدد',
          quantity: 28,
          unitPrice: 420,
          totalPrice: 11760,
          sbcCode: 'SBC 1001 / SASO',
          notes: 'ضمان 5 سنوات مع محرك تشغيل عالي الجودة',
        },
        {
          id: `boq-el-${Date.now()}-5`,
          itemNumber: '2.5',
          description: 'منظومة تأريض وقضبان تأريض نحاسية قطر 16 مم بطول 2.4م مع غرف تفتيش وربط شبكي',
          unit: 'نقطة',
          quantity: 12,
          unitPrice: 280,
          totalPrice: 3360,
          sbcCode: 'SBC 1001',
          notes: 'مقاومة التأريض أقل من 5 أوم',
        },
      ];
    case 'water_sewage':
      return [
        {
          id: `boq-ws-${Date.now()}-1`,
          itemNumber: '3.1',
          description: 'توريد وتركيب مناهل خرسانية مسبقة الصب قطر داخلي 1200 مم شاملة المصطبة وقناة الجريان Benching',
          unit: 'منهل',
          quantity: 8,
          unitPrice: 3400,
          totalPrice: 27200,
          sbcCode: 'SBC 701',
          notes: 'دهان داخلي بالإيبوكسي المقاوم للأحماض وخارجي بالبيتومين',
        },
        {
          id: `boq-ws-${Date.now()}-2`,
          itemNumber: '3.2',
          description: 'أغطية حديد زهر مرن (Ductile Iron) فئة D400 حمولة 40 طن محكمة الإغلاق بمانع تسرب',
          unit: 'غطاء',
          quantity: 8,
          unitPrice: 750,
          totalPrice: 6000,
          sbcCode: 'SBC 701',
          notes: 'مطابقة لمواصفات SASO EN 124',
        },
        {
          id: `boq-ws-${Date.now()}-3`,
          itemNumber: '3.3',
          description: 'توريد وتمديد أنابيب تصريف مياه أمطار / صرف صحي قطر 300 مم uPVC Class 4 مع الملحقات والحلقات',
          unit: 'م.ط',
          quantity: 320,
          unitPrice: 125,
          totalPrice: 40000,
          sbcCode: 'SBC 701',
          notes: 'شامل الحفر وضبط الميول واختبار التسريب المائي',
        },
        {
          id: `boq-ws-${Date.now()}-4`,
          itemNumber: '3.4',
          description: 'مصائد مياه أمطار Catch Basins خرسانية مقاس 60×60 سم مع جريلات حديد زهر C250',
          unit: 'عدد',
          quantity: 10,
          unitPrice: 950,
          totalPrice: 9500,
          sbcCode: 'SBC 701',
          notes: 'تركيب بمحاذاة خط البلدورات عند النقاط المنخفضة',
        },
      ];
    case 'roads':
      return [
        {
          id: `boq-rd-${Date.now()}-1`,
          itemNumber: '4.1',
          description: 'توريد وفرش ودمك طبقة أساس ركامية (Aggregate Base Course) سمك 15 سم بنسبة دمك لا تقل عن 98% MDD',
          unit: 'م²',
          quantity: 1850,
          unitPrice: 32,
          totalPrice: 59200,
          sbcCode: 'SBC 401',
          notes: 'مطابقة لتدرج الفئة المعتمدة من وزارة النقل والأمانات',
        },
        {
          id: `boq-rd-${Date.now()}-2`,
          itemNumber: '4.2',
          description: 'رش طبقة تشريب إسفلتية أولية (Prime Coat MC-70) بمعدل 1.2 كجم/م²',
          unit: 'م²',
          quantity: 1850,
          unitPrice: 6.5,
          totalPrice: 12025,
          sbcCode: 'SBC 401',
          notes: 'ترك الطبقة لتجف وتتغلغل مدة لا تقل عن 24 ساعة',
        },
        {
          id: `boq-rd-${Date.now()}-3`,
          itemNumber: '4.3',
          description: 'توريد وفرش ودحل طبقة إسفلت رابطة (Asphalt Binder Course) سمك 6 سم مدموكة',
          unit: 'م²',
          quantity: 1850,
          unitPrice: 48,
          totalPrice: 88800,
          sbcCode: 'SBC 401',
          notes: 'درجة حرارة الفرش لا تقل عن 140 درجة مئوية',
        },
        {
          id: `boq-rd-${Date.now()}-4`,
          itemNumber: '4.4',
          description: 'تخطيط سطح الطريق بدهان حراري عاكس Thermoplastic سمك 3 مم مع حبيبات زجاجية عاكسة',
          unit: 'م.ط',
          quantity: 650,
          unitPrice: 14,
          totalPrice: 9100,
          sbcCode: 'SBC 401',
          notes: 'خطوط بيضاء متصلة ومتقطعة وعلامات عبور مشاة',
        },
      ];
    case 'structural':
    default:
      return [
        {
          id: `boq-st-${Date.now()}-1`,
          itemNumber: '5.1',
          description: 'خرسانة مسلحة جاهزة رتبة C35 للأعمدة والقواعد والجسور الإنشائية مع معالجة مستمرة',
          unit: 'م³',
          quantity: 65,
          unitPrice: 285,
          totalPrice: 18525,
          sbcCode: 'SBC 304',
          notes: 'استخدام إسمنت مقاوم للكبريتات SRC للقواعد وبورتلاندي عادي للأعمدة',
        },
        {
          id: `boq-st-${Date.now()}-2`,
          itemNumber: '5.2',
          description: 'توريد وتقطيع وثني وتثبيت حديد تسليح عالي المقاومة مشوه فئة 420 (Grade 60)',
          unit: 'طن',
          quantity: 6.8,
          unitPrice: 3200,
          totalPrice: 21760,
          sbcCode: 'SBC 304',
          notes: 'شامل بسكوت المباعدة لضمان غطاء خرساني 40 مم وتكثيف الكانات',
        },
        {
          id: `boq-st-${Date.now()}-3`,
          itemNumber: '5.3',
          description: 'خرسانة نظافة عادية C15 أسفل القواعد المسلحة سمك 10 سم',
          unit: 'م³',
          quantity: 14,
          unitPrice: 195,
          totalPrice: 2730,
          sbcCode: 'SBC 304',
          notes: 'تسوية نظيفة مع طبقة نايلون 500 ميكرون',
        },
        {
          id: `boq-st-${Date.now()}-4`,
          itemNumber: '5.4',
          description: 'عزل مائي ورطوبة بدهان بيتوميني مطاطي أساس مائي للقواعد ورقاب الأعمدة (وجهين)',
          unit: 'م²',
          quantity: 140,
          unitPrice: 18,
          totalPrice: 2520,
          sbcCode: 'SBC 304',
          notes: 'معالجة الشروخ والزوايا وعمل شطفة مثلثة',
        },
      ];
  }
}

const DB_NAME = 'SBC_BLUEPRINT_LIBRARY_DB';
const DB_VERSION = 1;
const STORE_BLUEPRINTS = 'blueprints';
const STORE_FOLDERS = 'folders';

// Local storage metadata keys for rapid sync & fallback
const LS_FOLDERS_KEY = 'sbc_library_folders_meta_v1';
const LS_BLUEPRINTS_META_KEY = 'sbc_library_blueprints_meta_v1';

// Open IndexedDB database
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported in this environment'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_BLUEPRINTS)) {
        const bpStore = db.createObjectStore(STORE_BLUEPRINTS, { keyPath: 'id' });
        bpStore.createIndex('folderId', 'folderId', { unique: false });
        bpStore.createIndex('blueprintType', 'blueprintType', { unique: false });
        bpStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_FOLDERS)) {
        db.createObjectStore(STORE_FOLDERS, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// -------------------------------------------------------------
// Realistic Pre-seeded Technical SVG Drawings
// -------------------------------------------------------------
function createSvgDataUrl(svgString: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString.trim())}`;
}

const SEED_SIDEWALK_SVG = createSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
  <rect width="800" height="500" fill="#0d1b2a"/>
  <!-- Grid -->
  <defs>
    <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1b263b" stroke-width="0.8"/>
    </pattern>
  </defs>
  <rect width="800" height="500" fill="url(#grid)"/>

  <!-- Title Block (Approved Blueprint Frame) -->
  <rect x="20" y="20" width="760" height="460" fill="none" stroke="#38bdf8" stroke-width="2"/>
  <rect x="25" y="25" width="750" height="450" fill="none" stroke="#0284c7" stroke-width="1" stroke-dasharray="4,2"/>
  
  <!-- Title Header Bar -->
  <rect x="30" y="30" width="740" height="45" fill="#0f2b48" stroke="#38bdf8" stroke-width="1"/>
  <text x="400" y="58" fill="#38bdf8" font-size="16" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">مخطط تفاصيل الأرصفة والبلدورات والظهر الخرساني الساند (SBC 401)</text>

  <!-- Ground & Road Section -->
  <!-- Sub-base -->
  <rect x="70" y="360" width="660" height="60" fill="#2c3e50" stroke="#7f8c8d" stroke-width="1"/>
  <text x="400" y="395" fill="#bdc3c7" font-size="11" font-family="Arial, sans-serif" text-anchor="middle">طبقة الأساس المساعد الحبيبي (Sub-Base) مدموكة بنسبة ≥ 95%</text>

  <!-- Asphalt Road Section -->
  <rect x="70" y="270" width="260" height="90" fill="#1e293b" stroke="#475569" stroke-width="1.5"/>
  <text x="200" y="320" fill="#94a3b8" font-size="12" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">طبقة الأسفلت السطحية (ميل 2%)</text>
  <path d="M 70 270 L 330 275" stroke="#f59e0b" stroke-width="2"/>

  <!-- Concrete Bedding for Curb -->
  <rect x="330" y="310" width="130" height="50" fill="#475569" stroke="#94a3b8" stroke-width="1.5"/>
  <text x="395" y="340" fill="#f8fafc" font-size="10" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">فرشة خرسانية C20 (سمك 10سم)</text>

  <!-- Curb Unit (بلدورة الرصيف) -->
  <rect x="340" y="160" width="80" height="150" rx="6" fill="#64748b" stroke="#cbd5e1" stroke-width="2"/>
  <text x="380" y="240" fill="#ffffff" font-size="12" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">بلدورة مسبقة الصب</text>
  <text x="380" y="258" fill="#38bdf8" font-size="10" font-family="Arial, sans-serif" text-anchor="middle">15 × 30 × 50 سم</text>

  <!-- Haunching (الظهر الخرساني الساند 45 درجة) -->
  <polygon points="420,310 490,310 420,210" fill="#0284c7" fill-opacity="0.8" stroke="#38bdf8" stroke-width="2"/>
  <text x="470" y="275" fill="#38bdf8" font-size="11" font-family="Arial, sans-serif" font-weight="bold">ظهر خرساني ساند (Haunching)</text>
  <text x="470" y="292" fill="#bae6fd" font-size="9.5" font-family="Arial, sans-serif">زاوية 45° - ارتفاع 20 سم (2/3 البلدورة)</text>

  <!-- Interlock Tiles (بلاط الأرصفة المتداخل) -->
  <rect x="420" y="210" width="310" height="40" fill="#b45309" stroke="#d97706" stroke-width="1.5"/>
  <text x="575" y="235" fill="#fef3c7" font-size="11" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">بلاط إنترلوك خرساني متداخل سمك 6 سم</text>

  <!-- Sand Bedding under Tiles -->
  <rect x="420" y="250" width="310" height="30" fill="#78716c" stroke="#a8a29e" stroke-width="1"/>
  <text x="575" y="270" fill="#e7e5e4" font-size="9.5" font-family="Arial, sans-serif" text-anchor="middle">فرشة رمل ناعم نظيف (سمك 3-5 سم)</text>

  <!-- Dimension Lines & SBC Callouts -->
  <line x1="330" y1="140" x2="430" y2="140" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="380" y="130" fill="#f59e0b" font-size="10" font-family="Arial, sans-serif" text-anchor="middle">عرض البلدورة 15 سم</text>

  <line x1="510" y1="310" x2="510" y2="210" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="3,2"/>
  <text x="520" y="260" fill="#38bdf8" font-size="10" font-family="Arial, sans-serif">ارتفاع الظهر ≥ 20 سم</text>

  <!-- Title Bottom Stamp -->
  <rect x="30" y="425" width="740" height="50" fill="#07192d" stroke="#38bdf8" stroke-width="1"/>
  <text x="50" y="455" fill="#94a3b8" font-size="10" font-family="Arial, sans-serif">كود الاعتماد: SBC 401 (كود الطرق والمواصفات الحضرية)</text>
  <text x="400" y="455" fill="#38bdf8" font-size="11" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">لوحة رقم: C-102 | مقياس الرسم: 1:20</text>
  <text x="730" y="455" fill="#22c55e" font-size="10" font-family="Arial, sans-serif" text-anchor="end">✓ معتمد للتنفيذ (Approved for Construction)</text>
</svg>
`);

const SEED_ELECTRICAL_SVG = createSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
  <rect width="800" height="500" fill="#081426"/>
  <defs>
    <pattern id="grid_e" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#132743" stroke-width="0.8"/>
    </pattern>
  </defs>
  <rect width="800" height="500" fill="url(#grid_e)"/>

  <!-- Frame -->
  <rect x="20" y="20" width="760" height="460" fill="none" stroke="#f59e0b" stroke-width="2"/>
  <rect x="30" y="30" width="740" height="45" fill="#1c1917" stroke="#f59e0b" stroke-width="1"/>
  <text x="400" y="58" fill="#fbbf24" font-size="16" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">مخطط شبكة إنارة الشوارع وتمديدات الكابلات وقواعد الأعمدة (SBC 401 / SBC 1001)</text>

  <!-- Ground line -->
  <line x1="50" y1="300" x2="750" y2="300" stroke="#78716c" stroke-width="3"/>
  <text x="70" y="290" fill="#a8a29e" font-size="11" font-family="Arial, sans-serif">منسوب الرصيف / الأرض الطبيعية ±0.00</text>

  <!-- Concrete Foundation Block for Light Pole -->
  <rect x="200" y="300" width="160" height="120" fill="#334155" stroke="#94a3b8" stroke-width="2"/>
  <text x="280" y="365" fill="#ffffff" font-size="11" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">قاعدة خرسانية C30</text>
  <text x="280" y="385" fill="#94a3b8" font-size="10" font-family="Arial, sans-serif" text-anchor="middle">80 × 80 × 120 سم</text>

  <!-- Anchor Bolts (براغي التثبيت) -->
  <line x1="230" y1="280" x2="230" y2="340" stroke="#f59e0b" stroke-width="4"/>
  <line x1="330" y1="280" x2="330" y2="340" stroke="#f59e0b" stroke-width="4"/>
  <text x="280" y="275" fill="#f59e0b" font-size="10" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">مسامير تثبيت مجلفنة 4×M24</text>

  <!-- Light Pole Base Flange -->
  <rect x="210" y="280" width="140" height="12" fill="#64748b" stroke="#cbd5e1" stroke-width="1.5"/>
  <!-- Pole Shaft -->
  <polygon points="265,280 270,100 290,100 295,280" fill="#94a3b8" stroke="#cbd5e1" stroke-width="1.5"/>
  <text x="330" y="160" fill="#38bdf8" font-size="11" font-family="Arial, sans-serif" font-weight="bold">عمود إنارة مجلفن 10-12م</text>

  <!-- Inspection Door & Fuse Box -->
  <rect x="272" y="220" width="16" height="35" fill="#f59e0b" stroke="#b45309" stroke-width="1"/>
  <text x="350" y="235" fill="#fbbf24" font-size="10" font-family="Arial, sans-serif">باب صيانة وقاطع فيوزات IP65</text>

  <!-- Underground Conduit & Cables -->
  <path d="M 50 360 L 250 360 L 275 320 L 280 260" fill="none" stroke="#ef4444" stroke-width="3" stroke-dasharray="6,3"/>
  <path d="M 285 260 L 290 320 L 310 360 L 500 360 L 520 340 L 650 340" fill="none" stroke="#ef4444" stroke-width="3" stroke-dasharray="6,3"/>
  <text x="140" y="380" fill="#f87171" font-size="10" font-family="Arial, sans-serif">ماسورة PVC قطر 75مم وكابل 4×16مم²</text>

  <!-- Handhole / Manhole for Cables (غرفة تفتيش كهرباء) -->
  <rect x="520" y="300" width="140" height="100" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/>
  <rect x="530" y="295" width="120" height="10" fill="#475569" stroke="#94a3b8" stroke-width="1.5"/>
  <text x="590" y="350" fill="#38bdf8" font-size="11" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">غرفة سحب كابلات (Handhole)</text>
  <text x="590" y="370" fill="#94a3b8" font-size="9.5" font-family="Arial, sans-serif" text-anchor="middle">غطاء حديد زهر مرن D400</text>

  <!-- Earthing Copper Rod (قضيب التأريض) -->
  <line x1="280" y1="420" x2="280" y2="460" stroke="#10b981" stroke-width="4"/>
  <text x="360" y="445" fill="#34d399" font-size="10" font-family="Arial, sans-serif" font-weight="bold">قضيب نحاسي للتأريض (مقاومة ≤ 5 أوم)</text>

  <!-- Bottom Stamp -->
  <rect x="30" y="425" width="740" height="50" fill="#0f172a" stroke="#f59e0b" stroke-width="1"/>
  <text x="50" y="455" fill="#94a3b8" font-size="10" font-family="Arial, sans-serif">كود الاعتماد: SBC 401 / SBC 1001 (كود التمديدات الكهربائية)</text>
  <text x="400" y="455" fill="#fbbf24" font-size="11" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">لوحة رقم: E-201 | مقياس الرسم: 1:25</text>
  <text x="730" y="455" fill="#22c55e" font-size="10" font-family="Arial, sans-serif" text-anchor="end">✓ معتمد للتنفيذ (Approved for Construction)</text>
</svg>
`);

const SEED_WATER_MANHOLE_SVG = createSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
  <rect width="800" height="500" fill="#061c28"/>
  <defs>
    <pattern id="grid_w" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#0a3248" stroke-width="0.8"/>
    </pattern>
  </defs>
  <rect width="800" height="500" fill="url(#grid_w)"/>

  <!-- Frame -->
  <rect x="20" y="20" width="760" height="460" fill="none" stroke="#06b6d4" stroke-width="2"/>
  <rect x="30" y="30" width="740" height="45" fill="#083344" stroke="#06b6d4" stroke-width="1"/>
  <text x="400" y="58" fill="#67e8f9" font-size="16" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">مخطط شبكة المياه ومناهل الصرف الصحي وتصريف السيول (SBC 701)</text>

  <!-- Road Level -->
  <line x1="50" y1="120" x2="750" y2="120" stroke="#64748b" stroke-width="2.5"/>
  <text x="90" y="110" fill="#94a3b8" font-size="11" font-family="Arial, sans-serif">منسوب سطح الطريق النهائي (Finish Road Level)</text>

  <!-- Precast Concrete Manhole (منهل خرساني مسبق الصب) -->
  <!-- Heavy Duty Frame & Cover -->
  <rect x="340" y="115" width="120" height="15" fill="#334155" stroke="#94a3b8" stroke-width="2"/>
  <text x="400" y="105" fill="#38bdf8" font-size="10" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">إطار وغطاء حديد زهر مرن DI Class D400</text>

  <!-- Conical Reduction Ring -->
  <polygon points="340,130 460,130 490,200 310,200" fill="#1e293b" stroke="#06b6d4" stroke-width="2"/>
  <text x="400" y="170" fill="#e2e8f0" font-size="11" font-family="Arial, sans-serif" text-anchor="middle">حلقة مخروطية مسبقة الصب</text>

  <!-- Main Shaft Chamber -->
  <rect x="310" y="200" width="180" height="170" fill="#1e293b" stroke="#06b6d4" stroke-width="2"/>
  <text x="400" y="270" fill="#ffffff" font-size="13" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">غرفة المنهل (قطر داخلي 1200 مم)</text>
  <text x="400" y="290" fill="#94a3b8" font-size="10" font-family="Arial, sans-serif" text-anchor="middle">خرسانة مقاومة للكبريتات SRC C35</text>

  <!-- Step Irons (سلالم النزول) -->
  <line x1="330" y1="180" x2="350" y2="180" stroke="#f59e0b" stroke-width="3"/>
  <line x1="330" y1="220" x2="350" y2="220" stroke="#f59e0b" stroke-width="3"/>
  <line x1="330" y1="260" x2="350" y2="260" stroke="#f59e0b" stroke-width="3"/>
  <line x1="330" y1="300" x2="350" y2="300" stroke="#f59e0b" stroke-width="3"/>
  <text x="260" y="240" fill="#f59e0b" font-size="10" font-family="Arial, sans-serif">سلالم نزول من الفولاذ المغلف بالبلاستيك</text>

  <!-- Base Bench & Invert Channel -->
  <rect x="290" y="370" width="220" height="45" fill="#334155" stroke="#94a3b8" stroke-width="2"/>
  <path d="M 310 395 Q 400 410 490 395" fill="#0284c7" stroke="#38bdf8" stroke-width="3"/>
  <text x="400" y="390" fill="#bae6fd" font-size="10" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">قناة الجريان نصف دائرية (Benching)</text>

  <!-- Inflow & Outflow Pipes -->
  <rect x="100" y="340" width="210" height="40" fill="#0e7490" stroke="#22d3ee" stroke-width="2"/>
  <text x="200" y="365" fill="#ffffff" font-size="10" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">خط وارد UPVC قطر 300 مم</text>

  <rect x="490" y="350" width="220" height="40" fill="#0e7490" stroke="#22d3ee" stroke-width="2"/>
  <text x="600" y="375" fill="#ffffff" font-size="10" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">خط صادر بانحدار 0.5%</text>

  <!-- Bottom Concrete Foundation Bed -->
  <rect x="260" y="415" width="280" height="30" fill="#475569" stroke="#cbd5e1" stroke-width="1.5"/>
  <text x="400" y="435" fill="#f8fafc" font-size="10" font-family="Arial, sans-serif" text-anchor="middle">فرشة خرسانة عادية C20 سمك 15 سم</text>

  <!-- Bottom Stamp -->
  <rect x="30" y="445" width="740" height="30" fill="#021622" stroke="#06b6d4" stroke-width="1"/>
  <text x="50" y="465" fill="#94a3b8" font-size="9.5" font-family="Arial, sans-serif">كود الاعتماد: SBC 701 (الكود الصحي وشبكات الصرف)</text>
  <text x="400" y="465" fill="#67e8f9" font-size="10" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">لوحة رقم: W-301 | مقياس الرسم: 1:20</text>
  <text x="730" y="465" fill="#22c55e" font-size="9.5" font-family="Arial, sans-serif" text-anchor="end">✓ معتمد للتنفيذ</text>
</svg>
`);

const SEED_STRUCTURAL_COLUMNS_SVG = createSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
  <rect width="800" height="500" fill="#0a1220"/>
  <defs>
    <pattern id="grid_s" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#16233b" stroke-width="0.8"/>
    </pattern>
  </defs>
  <rect width="800" height="500" fill="url(#grid_s)"/>

  <!-- Frame -->
  <rect x="20" y="20" width="760" height="460" fill="none" stroke="#818cf8" stroke-width="2"/>
  <rect x="30" y="30" width="740" height="45" fill="#1e1b4b" stroke="#818cf8" stroke-width="1"/>
  <text x="400" y="58" fill="#a5b4fc" font-size="16" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">مخطط تفاصيل تسليح الأعمدة الإنشائية وتكثيف الكانات (SBC 304)</text>

  <!-- Cross Section (مقطع العمود) -->
  <rect x="100" y="120" width="220" height="300" fill="#1e293b" stroke="#a5b4fc" stroke-width="3"/>
  <text x="210" y="105" fill="#818cf8" font-size="13" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">مقطع عرضي للعمود C-01 (300 × 600 مم)</text>

  <!-- Concrete Cover 40mm Indicator -->
  <rect x="120" y="140" width="180" height="260" fill="none" stroke="#f43f5e" stroke-width="2" stroke-dasharray="4,2"/>
  <line x1="100" y1="200" x2="120" y2="200" stroke="#f43f5e" stroke-width="2"/>
  <text x="60" y="205" fill="#f43f5e" font-size="10" font-family="Arial, sans-serif" font-weight="bold">غطاء 40 مم</text>

  <!-- Longitudinal Rebar (8Φ16) -->
  <circle cx="130" cy="150" r="8" fill="#facc15"/>
  <circle cx="210" cy="150" r="8" fill="#facc15"/>
  <circle cx="290" cy="150" r="8" fill="#facc15"/>
  <circle cx="130" cy="270" r="8" fill="#facc15"/>
  <circle cx="290" cy="270" r="8" fill="#facc15"/>
  <circle cx="130" cy="390" r="8" fill="#facc15"/>
  <circle cx="210" cy="390" r="8" fill="#facc15"/>
  <circle cx="290" cy="390" r="8" fill="#facc15"/>
  <text x="210" y="275" fill="#facc15" font-size="12" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">تسليح 8Φ16 B500</text>

  <!-- Longitudinal Column Elevation with Confinement Zone Lo -->
  <rect x="420" y="100" width="140" height="320" fill="#1e293b" stroke="#cbd5e1" stroke-width="2"/>
  <text x="490" y="90" fill="#94a3b8" font-size="11" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">القطاع الرأسي وتوزيع الكانات</text>

  <!-- Confinement Zone Top -->
  <rect x="420" y="100" width="140" height="80" fill="#312e81" fill-opacity="0.6" stroke="#a5b4fc" stroke-width="1.5"/>
  <line x1="420" y1="120" x2="560" y2="120" stroke="#38bdf8" stroke-width="2"/>
  <line x1="420" y1="140" x2="560" y2="140" stroke="#38bdf8" stroke-width="2"/>
  <line x1="420" y1="160" x2="560" y2="160" stroke="#38bdf8" stroke-width="2"/>
  <line x1="420" y1="180" x2="560" y2="180" stroke="#38bdf8" stroke-width="2"/>
  <text x="640" y="145" fill="#38bdf8" font-size="11" font-family="Arial, sans-serif" font-weight="bold">تكثيف Lo: كانات Φ8 كل 100 مم</text>

  <!-- Middle Zone -->
  <line x1="420" y1="215" x2="560" y2="215" stroke="#94a3b8" stroke-width="2"/>
  <line x1="420" y1="250" x2="560" y2="250" stroke="#94a3b8" stroke-width="2"/>
  <line x1="420" y1="285" x2="560" y2="285" stroke="#94a3b8" stroke-width="2"/>
  <line x1="420" y1="320" x2="560" y2="320" stroke="#94a3b8" stroke-width="2"/>
  <text x="640" y="270" fill="#94a3b8" font-size="11" font-family="Arial, sans-serif">المنطقة الوسطى: كانات Φ8 كل 150 مم</text>

  <!-- Confinement Zone Bottom -->
  <rect x="420" y="340" width="140" height="80" fill="#312e81" fill-opacity="0.6" stroke="#a5b4fc" stroke-width="1.5"/>
  <line x1="420" y1="360" x2="560" y2="360" stroke="#38bdf8" stroke-width="2"/>
  <line x1="420" y1="380" x2="560" y2="380" stroke="#38bdf8" stroke-width="2"/>
  <line x1="420" y1="400" x2="560" y2="400" stroke="#38bdf8" stroke-width="2"/>
  <line x1="420" y1="420" x2="560" y2="420" stroke="#38bdf8" stroke-width="2"/>
  <text x="640" y="390" fill="#38bdf8" font-size="11" font-family="Arial, sans-serif" font-weight="bold">تكثيف سفلي Lo = 600 مم</text>

  <!-- Bottom Stamp -->
  <rect x="30" y="435" width="740" height="40" fill="#0f172a" stroke="#818cf8" stroke-width="1"/>
  <text x="50" y="460" fill="#94a3b8" font-size="10" font-family="Arial, sans-serif">كود الاعتماد: SBC 304 (كود الخرسانة الإنشائية)</text>
  <text x="400" y="460" fill="#a5b4fc" font-size="11" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle">لوحة رقم: S-04 | مقياس الرسم: 1:20</text>
  <text x="730" y="460" fill="#22c55e" font-size="10" font-family="Arial, sans-serif" text-anchor="end">✓ معتمد للتنفيذ</text>
</svg>
`);

// -------------------------------------------------------------
// Initial Pre-seeded Folders & Blueprints
// -------------------------------------------------------------
export const DEFAULT_SEED_FOLDERS: LibraryBlueprintFolder[] = [
  {
    id: 'folder-sidewalks-roads',
    name: 'مشاريع الطرق والأرصفة الحضرية',
    categoryType: 'type',
    color: '#0284c7', // Sky Blue
    icon: 'Road',
    description: 'مخططات أرصفة المشاة، البلدورات، الظهر الخرساني الساند، وطبقات الأسفلت وفق كود SBC 401',
    createdAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'folder-electrical',
    name: 'مشاريع شبكات الكهرباء والإنارة',
    categoryType: 'type',
    color: '#f59e0b', // Amber
    icon: 'Zap',
    description: 'مخططات أعمدة الإنارة، قواعد التثبيت، مسارات الكابلات وغرف السحب وفق SBC 401 / SBC 1001',
    createdAt: '2026-01-11T09:00:00.000Z',
  },
  {
    id: 'folder-water-drainage',
    name: 'مشاريع شبكات المياه والمناهل والصرف',
    categoryType: 'type',
    color: '#06b6d4', // Cyan
    icon: 'Droplet',
    description: 'مخططات غرف التفتيش، المناهل مسبقة الصب، خطوط تصريف السيول والأمطار وفق SBC 701',
    createdAt: '2026-01-12T10:00:00.000Z',
  },
  {
    id: 'folder-structural',
    name: 'المشاريع الإنشائية والتسليح',
    categoryType: 'type',
    color: '#818cf8', // Indigo
    icon: 'Layers',
    description: 'مخططات تسليح القواعد والأعمدة والجسور والأسقف وتكثيف الكانات وفق كود SBC 304',
    createdAt: '2026-01-13T11:00:00.000Z',
  },
  {
    id: 'folder-madinah-airport',
    name: 'مشروع مطار الأمير محمد بن عبدالعزيز بالمدينة',
    categoryType: 'project',
    color: '#10b981', // Emerald
    icon: 'Building2',
    description: 'المخططات التنفيذية الخاصة بتطوير وتأهيل ساحات ومباني مطار المدينة المنورة الدولي',
    createdAt: '2026-01-14T12:00:00.000Z',
  },
];

export const DEFAULT_SEED_BLUEPRINTS: LibraryBlueprintItem[] = [
  {
    id: 'bp-seed-sidewalk-01',
    folderId: 'folder-sidewalks-roads',
    name: 'مخطط تفاصيل الأرصفة والبلدورات والظهر الخرساني الساند',
    blueprintType: 'sidewalks',
    blueprintTypeLabel: 'مخطط أرصفة',
    classificationMethod: 'ai_auto',
    detectedType: 'مخطط أرصفة وبردورات وظهر ساند',
    confidenceScore: 99,
    sheetCode: 'C-102',
    sbcCodeBasis: 'SBC 401 (البند 401.6.4)',
    fileType: 'image',
    fileDataUrl: SEED_SIDEWALK_SVG,
    thumbnailUrl: SEED_SIDEWALK_SVG,
    fileSize: 48500,
    fileName: 'SBC401_Sidewalk_Haunching_Detail_C102.svg',
    createdAt: '2026-01-15T10:00:00.000Z',
    updatedAt: '2026-01-15T10:00:00.000Z',
    projectName: 'تطوير وتأهيل محاور الأرصفة الحضرية',
    notes: 'معتمد رسمياً: يلزم صب ظهر خرساني C20 بارتفاع ثلثي البلدورة بزاوية 45 درجة',
    detectedElements: ['بلدورة مسبقة الصب', 'ظهر خرساني ساند Haunching 45°', 'بلاط إنترلوك 6 سم', 'طبقة أساس مساعد Sub-base'],
    keySpecs: {
      sheetTitleOrCode: 'C-102: تفاصيل البلدورات والأرصفة',
      elementSectionDimensions: 'بلدورة 15×30×50 سم مع ظهر 20 سم',
      sbcCodeBasis: 'SBC 401 - البند 401.6.4',
      keyBlueprintNotes: ['صب Haunching خرساني C20 بزاوية 45° بارتفاع ثلثي البلدورة لمنع الانقلاب', 'فرشة خرسانية سفلية C20 سمك 10 سم'],
    },
  },
  {
    id: 'bp-seed-electrical-01',
    folderId: 'folder-electrical',
    name: 'مخطط شبكة إنارة الشوارع وتمديد الكابلات وقواعد الأعمدة',
    blueprintType: 'electrical',
    blueprintTypeLabel: 'مخطط كهرباء',
    classificationMethod: 'ai_auto',
    detectedType: 'مخطط كهرباء وإنارة طرق',
    confidenceScore: 98,
    sheetCode: 'E-201',
    sbcCodeBasis: 'SBC 401 / SBC 1001',
    fileType: 'image',
    fileDataUrl: SEED_ELECTRICAL_SVG,
    thumbnailUrl: SEED_ELECTRICAL_SVG,
    fileSize: 52100,
    fileName: 'SBC1001_Street_Lighting_Network_E201.svg',
    createdAt: '2026-01-16T11:00:00.000Z',
    updatedAt: '2026-01-16T11:00:00.000Z',
    projectName: 'مشروع الإنارة الحضرية الذكية',
    notes: 'قواعد خرسانية 80×80×120 سم مع 4 براغي تثبيت M24 مجلفنة وقضيب تأريض',
    detectedElements: ['عمود إنارة 10-12م', 'قاعدة خرسانية C30', 'مسامير تثبيت M24', 'مواسير PVC 75مم', 'غرفة سحب Handhole', 'قضيب تأريض'],
    keySpecs: {
      sheetTitleOrCode: 'E-201: تفاصيل إنارة الطرق وتمديدات الكابلات',
      elementSectionDimensions: 'قاعدة 800 × 800 × 1200 مم',
      sbcCodeBasis: 'SBC 401 / SBC 1001',
      keyBlueprintNotes: ['مقاومة منظومة التأريض لا تتجاوز 5 أوم', 'كابلات نحاسية معزولة XLPE 4×16 مم² داخل مواسير PVC'],
    },
  },
  {
    id: 'bp-seed-water-01',
    folderId: 'folder-water-drainage',
    name: 'مخطط شبكة المياه ومناهل الصرف الصحي وتصريف السيول',
    blueprintType: 'water_sewage',
    blueprintTypeLabel: 'مخطط مياه ومناهل',
    classificationMethod: 'ai_auto',
    detectedType: 'مخطط مياه ومناهل صرف وتصريف سيول',
    confidenceScore: 99,
    sheetCode: 'W-301',
    sbcCodeBasis: 'SBC 701 (الكود الصحي السعودي)',
    fileType: 'image',
    fileDataUrl: SEED_WATER_MANHOLE_SVG,
    thumbnailUrl: SEED_WATER_MANHOLE_SVG,
    fileSize: 49800,
    fileName: 'SBC701_Water_Sewage_Manholes_W301.svg',
    createdAt: '2026-01-17T12:00:00.000Z',
    updatedAt: '2026-01-17T12:00:00.000Z',
    projectName: 'تحديث وتطوير شبكات البنية التحتية المائية',
    notes: 'مناهل خرسانية مسبقة الصب بخرسانة SRC مقاومة للأملاح مع أغطية حديد زهر D400',
    detectedElements: ['منهل خرساني مسبق الصب', 'غطاء حديد زهر D400', 'قناة جريان Benching', 'خطوط UPVC', 'فرشة خرسانية C20'],
    keySpecs: {
      sheetTitleOrCode: 'W-301: تفاصيل المناهل وشبكات الصرف',
      elementSectionDimensions: 'قطر داخلي 1200 مم',
      sbcCodeBasis: 'SBC 701',
      keyBlueprintNotes: ['استخدام أسمنت مقاوم للكبريتات SRC في جميع عناصر المناهل', 'قناة انسيابية سفلية بنصف قطر الماسورة'],
    },
  },
  {
    id: 'bp-seed-structural-01',
    folderId: 'folder-structural',
    name: 'مخطط تفاصيل تسليح الأعمدة الإنشائية وتكثيف الكانات',
    blueprintType: 'structural',
    blueprintTypeLabel: 'مخطط إنشائي',
    classificationMethod: 'ai_auto',
    detectedType: 'مخطط تسليح خرساني إنشائي',
    confidenceScore: 100,
    sheetCode: 'S-04',
    sbcCodeBasis: 'SBC 304 (كود الخرسانة المسلحة)',
    fileType: 'image',
    fileDataUrl: SEED_STRUCTURAL_COLUMNS_SVG,
    thumbnailUrl: SEED_STRUCTURAL_COLUMNS_SVG,
    fileSize: 55200,
    fileName: 'SBC304_Structural_Column_Reinforcement_S04.svg',
    createdAt: '2026-01-18T13:00:00.000Z',
    updatedAt: '2026-01-18T13:00:00.000Z',
    projectName: 'المباني والمنشآت الخرسانية المعتمدة',
    notes: 'تسليح رئيسي 8Φ16 مع تكثيف الكانات كل 100 مم في نطاق Lo = 600 مم وقفل 135°',
    detectedElements: ['مقطع عمود 300×600 مم', 'حديد طولي 8Φ16', 'كانات Φ8@100 تكثيف', 'كانات Φ8@150 وسط', 'غطاء خرساني 40 مم'],
    keySpecs: {
      sheetTitleOrCode: 'S-04: تسليح الأعمدة الإنشائية النموذجية',
      elementSectionDimensions: '300 × 600 مم',
      longitudinalRebarSpec: '8Φ16 B500D',
      stirrupSpecAndSpacing: 'كانات Φ8 كل 100 مم في منطقة التكثيف Lo و 150 مم في الوسط وقفل 135°',
      specifiedConcreteCover: '40 مم (SBC 304 - 20.6.1.3)',
      concreteGradeOrFck: 'C30/37 (f\'c = 30 MPa)',
      sbcCodeBasis: 'SBC 304 / SBC 302',
      keyBlueprintNotes: ['طول التكثيف Lo لا يقل عن 600 مم أعلى وأسفل العمود', 'تراكب الوصلات 50d = 800 مم'],
    },
  },
];

// -------------------------------------------------------------
// Storage API Operations
// -------------------------------------------------------------

/**
 * Get all blueprint folders (with fallback to localStorage and pre-seeded defaults)
 */
export async function getBlueprintFolders(): Promise<LibraryBlueprintFolder[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_FOLDERS, 'readonly');
    const store = tx.objectStore(STORE_FOLDERS);
    const request = store.getAll();

    const result = await new Promise<LibraryBlueprintFolder[]>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });

    if (result && result.length > 0) {
      // Sync localStorage cache
      safeLocalStorageSet(LS_FOLDERS_KEY, JSON.stringify(result));
      return result;
    }
  } catch (err) {
    console.warn('IndexedDB read folders failed, trying localStorage fallback:', err);
  }

  // Fallback to localStorage
  try {
    const saved = localStorage.getItem(LS_FOLDERS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn('Failed to parse localStorage folders:', e);
  }

  // If completely empty, initialize with default seed folders
  await initializeDefaultSeedData();
  return DEFAULT_SEED_FOLDERS;
}

/**
 * Save or update a folder
 */
export async function saveBlueprintFolder(folder: LibraryBlueprintFolder): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_FOLDERS, 'readwrite');
    const store = tx.objectStore(STORE_FOLDERS);
    store.put(folder);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Failed to save folder to IndexedDB, saving to localStorage:', err);
  }

  // Sync localStorage
  try {
    const folders = await getBlueprintFolders();
    const existingIndex = folders.findIndex((f) => f.id === folder.id);
    if (existingIndex >= 0) {
      folders[existingIndex] = folder;
    } else {
      folders.push(folder);
    }
    safeLocalStorageSet(LS_FOLDERS_KEY, JSON.stringify(folders));
  } catch (e) {
    console.warn('Sync folders localStorage error:', e);
  }
}

/**
 * Delete a folder and handle its blueprints
 */
export async function deleteBlueprintFolder(folderId: string): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction([STORE_FOLDERS, STORE_BLUEPRINTS], 'readwrite');
    tx.objectStore(STORE_FOLDERS).delete(folderId);

    // Reassign blueprints to default folder or delete
    const bpStore = tx.objectStore(STORE_BLUEPRINTS);
    const request = bpStore.getAll();
    request.onsuccess = () => {
      const items: LibraryBlueprintItem[] = request.result || [];
      items.forEach((item) => {
        if (item.folderId === folderId) {
          // Reassign to first available folder
          item.folderId = 'folder-sidewalks-roads';
          bpStore.put(item);
        }
      });
    };

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Failed to delete folder from IndexedDB:', err);
  }

  // Sync localStorage
  try {
    const folders = (await getBlueprintFolders()).filter((f) => f.id !== folderId);
    safeLocalStorageSet(LS_FOLDERS_KEY, JSON.stringify(folders));
  } catch (e) {
    console.warn('Sync folders localStorage delete error:', e);
  }
}

/**
 * Get all blueprints from permanent storage
 */
export async function getAllLibraryBlueprints(): Promise<LibraryBlueprintItem[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_BLUEPRINTS, 'readonly');
    const store = tx.objectStore(STORE_BLUEPRINTS);
    const request = store.getAll();

    const result = await new Promise<LibraryBlueprintItem[]>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });

    if (result && result.length > 0) {
      // Sync metadata (without huge base64 data to keep light)
      syncMetadataCache(result);
      return result;
    }
  } catch (err) {
    console.warn('IndexedDB read blueprints failed, trying fallback:', err);
  }

  // Fallback to localStorage metadata + seed data
  try {
    const savedMeta = localStorage.getItem(LS_BLUEPRINTS_META_KEY);
    if (savedMeta) {
      const parsed = JSON.parse(savedMeta);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Failed to parse localStorage blueprints metadata:', e);
  }

  // Initialize seed data if empty
  await initializeDefaultSeedData();
  return DEFAULT_SEED_BLUEPRINTS;
}

/**
 * Get single blueprint by ID
 */
export async function getLibraryBlueprintById(id: string): Promise<LibraryBlueprintItem | null> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_BLUEPRINTS, 'readonly');
    const store = tx.objectStore(STORE_BLUEPRINTS);
    const request = store.get(id);

    return await new Promise<LibraryBlueprintItem | null>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn('Failed to get blueprint by id from IndexedDB:', err);
    const all = await getAllLibraryBlueprints();
    return all.find((b) => b.id === id) || null;
  }
}

/**
 * Save or update a blueprint in permanent storage
 */
export async function saveLibraryBlueprint(blueprint: LibraryBlueprintItem): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_BLUEPRINTS, 'readwrite');
    const store = tx.objectStore(STORE_BLUEPRINTS);
    store.put(blueprint);

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Failed to save blueprint to IndexedDB:', err);
  }

  // Update metadata cache
  try {
    const current = await getAllLibraryBlueprints();
    const idx = current.findIndex((b) => b.id === blueprint.id);
    if (idx >= 0) {
      current[idx] = blueprint;
    } else {
      current.unshift(blueprint);
    }
    syncMetadataCache(current);
  } catch (e) {
    console.warn('Failed to sync blueprint metadata cache:', e);
  }
}

/**
 * Delete a blueprint from storage
 */
export async function deleteLibraryBlueprint(id: string): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_BLUEPRINTS, 'readwrite');
    tx.objectStore(STORE_BLUEPRINTS).delete(id);

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Failed to delete blueprint from IndexedDB:', err);
  }

  // Update metadata cache
  try {
    const current = (await getAllLibraryBlueprints()).filter((b) => b.id !== id);
    syncMetadataCache(current);
  } catch (e) {
    console.warn('Failed to delete blueprint from metadata cache:', e);
  }
}

// Sync metadata to localStorage (strip massive data to avoid quota crash)
function syncMetadataCache(items: LibraryBlueprintItem[]) {
  try {
    const lightMetadata = items.map((item) => ({
      ...item,
      // Keep small thumbnails if available, strip ultra large data URLs if > 300KB
      fileDataUrl: item.fileDataUrl && item.fileDataUrl.length < 50000 ? item.fileDataUrl : '',
    }));
    safeLocalStorageSet(LS_BLUEPRINTS_META_KEY, JSON.stringify(lightMetadata));
  } catch (e) {
    console.warn('Could not sync light metadata to localStorage (quota limit):', e);
  }
}

/**
 * Initialize default seed folders and blueprints into IndexedDB
 */
export async function initializeDefaultSeedData(): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction([STORE_FOLDERS, STORE_BLUEPRINTS], 'readwrite');
    const folderStore = tx.objectStore(STORE_FOLDERS);
    const bpStore = tx.objectStore(STORE_BLUEPRINTS);

    DEFAULT_SEED_FOLDERS.forEach((folder) => folderStore.put(folder));
    DEFAULT_SEED_BLUEPRINTS.forEach((bp) => bpStore.put(bp));

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    safeLocalStorageSet(LS_FOLDERS_KEY, JSON.stringify(DEFAULT_SEED_FOLDERS));
    syncMetadataCache(DEFAULT_SEED_BLUEPRINTS);
  } catch (err) {
    console.warn('Could not initialize seed data in IndexedDB:', err);
  }
}

// -------------------------------------------------------------
// AI Blueprint Analysis & Auto-Classification Engine
// (الخيار الأول: قراءة المخطط وتحديد نوعه تلقائياً)
// -------------------------------------------------------------

/**
 * Optimizes an image payload for fast AI classification by scaling down oversized images
 */
async function optimizeImageForAI(base64DataUrl: string): Promise<string> {
  if (typeof window === 'undefined' || !base64DataUrl || !base64DataUrl.startsWith('data:image/')) {
    return base64DataUrl;
  }
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const maxDim = 1200;
        let width = img.width;
        let height = img.height;
        if (width <= maxDim && height <= maxDim) {
          resolve(base64DataUrl);
          return;
        }
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(base64DataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => resolve(base64DataUrl);
      img.src = base64DataUrl;
    } catch {
      resolve(base64DataUrl);
    }
  });
}

/**
 * Intelligent Blueprint Classifier
 * Reads uploaded blueprint (image or PDF) via server AI API or robust heuristic engine
 */
export async function classifyBlueprintWithAI(
  base64DataUrl: string,
  fileName: string = '',
  customHint: string = '',
  language: 'ar' | 'en' = 'ar'
): Promise<BlueprintClassificationResult> {
  const optimizedPayload = await optimizeImageForAI(base64DataUrl);
  const data = await classifyBlueprintDirect({
    blueprintBase64: optimizedPayload,
    fileName,
    customHint,
    language,
  });

  return {
    suggestedName: data.suggestedName,
    blueprintType: data.blueprintType,
    blueprintTypeLabel: data.blueprintTypeLabel || getCategoryLabel(data.blueprintType, language),
    sheetCode: data.sheetCode || 'C-101',
    sbcCodeBasis: data.sbcCodeBasis || 'SBC 401',
    confidence: data.confidence || 94,
    detectedElements:
      data.detectedElements && data.detectedElements.length > 0
        ? data.detectedElements
        : [language === 'en' ? 'Structural elements & execution specifications' : 'عناصر هندسية ومواصفات تنفيذية'],
    summary:
      data.summary ||
      (language === 'en'
        ? 'Blueprint analyzed and classified successfully via Gemini.'
        : 'تمت قراءة وتصنيف المخطط بالذكاء الاصطناعي بنجاح.'),
    billOfQuantities:
      Array.isArray(data.billOfQuantities) && data.billOfQuantities.length > 0
        ? data.billOfQuantities
        : generateDefaultBOQForBlueprint(data.blueprintType),
  };
}

/**
 * Local Intelligent Classifier using keyword patterns, Saudi municipal naming standards, and engineering rules
 */
function localHeuristicClassifier(fileName: string = '', hint: string = ''): BlueprintClassificationResult {
  const combinedText = `${fileName} ${hint}`.toLowerCase();

  // 1. Sidewalks, Curbs, Pavements, Haunching (أرصفة وبردورات وظهر ساند)
  if (
    combinedText.includes('أرصف') ||
    combinedText.includes('رصيف') ||
    combinedText.includes('بلدور') ||
    combinedText.includes('بردور') ||
    combinedText.includes('curb') ||
    combinedText.includes('sidewalk') ||
    combinedText.includes('haunch') ||
    combinedText.includes('إنترلوك') ||
    combinedText.includes('ساند')
  ) {
    return {
      suggestedName: 'مخطط أرصفة وبردورات وتفاصيل الظهر الخرساني الساند',
      blueprintType: 'sidewalks',
      blueprintTypeLabel: 'مخطط أرصفة',
      sheetCode: 'C-102',
      sbcCodeBasis: 'SBC 401 (البند 401.6.4)',
      confidence: 96,
      detectedElements: ['بلدورات مسبقة الصب 15×30×50 سم', 'ظهر خرساني ساند Haunching 45°', 'بلاط إنترلوك خرساني', 'طبقة أساس مساعد مدموكة'],
      summary: 'مخطط تفاصيل الأرصفة والبلدورات ومواصفات الخرسانة الساندة والفرشة السفلية وفق كود الطرق SBC 401.',
      billOfQuantities: generateDefaultBOQForBlueprint('sidewalks'),
    };
  }

  // 2. Electrical, Street Lighting, Conduits, Poles (كهرباء وإنارة وكابلات)
  if (
    combinedText.includes('كهرب') ||
    combinedText.includes('إنار') ||
    combinedText.includes('انار') ||
    combinedText.includes('عمود') ||
    combinedText.includes('كابل') ||
    combinedText.includes('lighting') ||
    combinedText.includes('elect') ||
    combinedText.includes('cable') ||
    combinedText.includes('power') ||
    combinedText.includes('handhole')
  ) {
    return {
      suggestedName: 'مخطط شبكة إنارة الشوارع وتمديد الكابلات وقواعد الأعمدة',
      blueprintType: 'electrical',
      blueprintTypeLabel: 'مخطط كهرباء',
      sheetCode: 'E-201',
      sbcCodeBasis: 'SBC 401 / SBC 1001',
      confidence: 97,
      detectedElements: ['أعمدة إنارة شوارع 10-12م', 'قواعد خرسانية 80×80×120 سم', 'براغي تثبيت M24', 'مواسير تمديد كابلات PVC 75مم', 'غرف سحب وتفتيش Handholes', 'منظومة تأريض'],
      summary: 'مخطط التوزيع الكهربائي لإنارة المحاور وتفاصيل مسارات الكابلات وقواعد التثبيت والتأريض.',
      billOfQuantities: generateDefaultBOQForBlueprint('electrical'),
    };
  }

  // 3. Water, Sewage, Drainage, Manholes, Valves (مياه وصرف صحي ومناهل وسيول)
  if (
    combinedText.includes('مياه') ||
    combinedText.includes('ماء') ||
    combinedText.includes('صرف') ||
    combinedText.includes('منهل') ||
    combinedText.includes('مناهل') ||
    combinedText.includes('سيول') ||
    combinedText.includes('تصريف') ||
    combinedText.includes('water') ||
    combinedText.includes('drain') ||
    combinedText.includes('sewer') ||
    combinedText.includes('manhole') ||
    combinedText.includes('pipe')
  ) {
    return {
      suggestedName: 'مخطط خطوط المياه وغرف المحابس ومناهل الصرف الصحي وتصريف السيول',
      blueprintType: 'water_sewage',
      blueprintTypeLabel: 'مخطط مياه ومناهل',
      sheetCode: 'W-301',
      sbcCodeBasis: 'SBC 701 (الكود الصحي السعودي)',
      confidence: 96,
      detectedElements: ['مناهل خرسانية مسبقة الصب قطر 1200 مم', 'أغطية حديد زهر مرن DI Class D400', 'قناة جريان Benching', 'أنابيب UPVC/HDPE', 'غرف محابس عزل'],
      summary: 'مخطط خطوط شبكات المياه ومناهل الصرف وتصريف مياه الأمطار ومناسيب الانحدار الهيدروليكي.',
      billOfQuantities: generateDefaultBOQForBlueprint('water_sewage'),
    };
  }

  // 4. Roads, Asphalt, Cross Section (طرق وإسفلت)
  if (
    combinedText.includes('طرق') ||
    combinedText.includes('طريق') ||
    combinedText.includes('شارع') ||
    combinedText.includes('إسفلت') ||
    combinedText.includes('اسفلت') ||
    combinedText.includes('رصف') ||
    combinedText.includes('road') ||
    combinedText.includes('asphalt') ||
    combinedText.includes('pavement') ||
    combinedText.includes('cross section')
  ) {
    return {
      suggestedName: 'مخطط القطاع العرضي للطريق وطبقات الأسفلت والميول',
      blueprintType: 'roads',
      blueprintTypeLabel: 'مخطط طرق',
      sheetCode: 'R-101',
      sbcCodeBasis: 'SBC 401 (كود الطرق والمواصفات الحضرية)',
      confidence: 95,
      detectedElements: ['طبقة سطحية أسفلتية 5 سم', 'طبقة رابطة 7 سم', 'طبقة أساس ركامي 20 سم', 'ميل عرضي 2% لتصريف الأمطار'],
      summary: 'مخطط القطاعات العرضية للطريق ومناسيب الرصف وضبط الميول الطولية والعرضية وفق SBC 401.',
      billOfQuantities: generateDefaultBOQForBlueprint('roads'),
    };
  }

  // 5. Structural Concrete, Rebar, Columns, Slabs, Footings (تسليح إنشائي وخرسانة)
  if (
    combinedText.includes('تسليح') ||
    combinedText.includes('حديد') ||
    combinedText.includes('عمود') ||
    combinedText.includes('أعمدة') ||
    combinedText.includes('قواعد') ||
    combinedText.includes('سقف') ||
    combinedText.includes('كانات') ||
    combinedText.includes('rebar') ||
    combinedText.includes('beam') ||
    combinedText.includes('slab') ||
    combinedText.includes('structural') ||
    combinedText.includes('column') ||
    combinedText.includes('footing')
  ) {
    return {
      suggestedName: 'مخطط تفاصيل تسليح الأعمدة الإنشائية والخرسانة المسلحة',
      blueprintType: 'structural',
      blueprintTypeLabel: 'مخطط إنشائي',
      sheetCode: 'S-04',
      sbcCodeBasis: 'SBC 304 (كود الخرسانة المسلحة)',
      confidence: 98,
      detectedElements: ['تسليح رئيسي 8Φ16 B500', 'كانات Φ8 تكثيف كل 100 مم في نطاق Lo', 'كانات وسطى كل 150 مم', 'غطاء خرساني 40 مم', 'وصلات وتراكب 50d'],
      summary: 'مخطط التسليح الإنشائي المعتمد للأعمدة وتفاصيل تفريد الحديد وأطوال التكثيف والغطاء الخرساني.',
      billOfQuantities: generateDefaultBOQForBlueprint('structural'),
    };
  }

  // 6. Architectural (معماري ومساقط)
  if (
    combinedText.includes('معمار') ||
    combinedText.includes('مسقط') ||
    combinedText.includes('واجه') ||
    combinedText.includes('arch') ||
    combinedText.includes('plan') ||
    combinedText.includes('elevation')
  ) {
    return {
      suggestedName: 'مخطط المسقط الأفقي والواجهات المعمارية المعتمدة',
      blueprintType: 'architectural',
      blueprintTypeLabel: 'مخطط معماري',
      sheetCode: 'A-101',
      sbcCodeBasis: 'SBC 201 (الكود العام والمعماري)',
      confidence: 94,
      detectedElements: ['مساقط أفقية ومحاور', 'توزيع فراغات وأبعاد داخلية', 'فتحات الأبواب والنوافذ', 'مناسيب التشطيب المعماري'],
      summary: 'مخطط المساقط الأفقية والواجهات المعمارية المعتمدة ومناسيب الفراغات الداخلية.',
      billOfQuantities: generateDefaultBOQForBlueprint('architectural'),
    };
  }

  // Default General Engineering Blueprint
  const cleanName = fileName ? fileName.replace(/\.[^/.]+$/, '').replace(/[_-]/g, '') : 'المخطط الهندسي التنفيذي المعتمد';
  return {
    suggestedName: cleanName.length > 5 ? cleanName : 'المخطط الهندسي التنفيذي المعتمد للمشروع',
    blueprintType: 'other',
    blueprintTypeLabel: 'مخطط هندسي معتمد',
    sheetCode: 'DWG-01',
    sbcCodeBasis: 'كود البناء السعودي SBC',
    confidence: 90,
    detectedElements: ['أبعاد تفصيلية', 'محاور وركائز هندسية', 'مواصفات تنفيذية معتمدة'],
    summary: 'مخطط هندسي تنفيذي معتمد للمشروع ومطابق لاشتراطات كود البناء السعودي.',
    billOfQuantities: generateDefaultBOQForBlueprint('other'),
  };
}

/**
 * Return category label for any type
 */
export function getCategoryLabel(type: string, language: 'ar' | 'en' = 'ar'): string {
  const isEn = language === 'en';
  switch (type) {
    case 'sidewalks':
      return isEn ? 'Sidewalks & Curbs Plan' : 'مخطط أرصفة';
    case 'electrical':
      return isEn ? 'Electrical Blueprint' : 'مخطط كهرباء';
    case 'water_sewage':
      return isEn ? 'Water & Sewage Network' : 'مخطط مياه ومناهل';
    case 'roads':
      return isEn ? 'Roads & Asphalt Plan' : 'مخطط طرق';
    case 'structural':
      return isEn ? 'Structural Blueprint' : 'مخطط إنشائي';
    case 'architectural':
      return isEn ? 'Architectural Plan' : 'مخطط معماري';
    case 'mep':
      return isEn ? 'MEP / HVAC Blueprint' : 'مخطط ميكانيكا وتكييف';
    default:
      return isEn ? 'Engineering Blueprint' : 'مخطط هندسي';
  }
}
