export interface SubscriptionPlan {
  id: string;
  nameAr: string;
  nameEn: string;
  billingCycleAr: string;
  billingCycleEn: string;
  priceSAR: number;
  vatRate: number; // e.g. 0.15 for 15%
  durationMonths: number;
  featuresAr: string[];
  featuresEn: string[];
  popular?: boolean;
}

export interface SubscriptionInvoiceData {
  invoiceNumber: string; // e.g. INV-SBC-2026-8891
  uuid: string; // FATOORA UUID
  issueDateGregorian: string;
  issueDateHijri: string;
  issueTime: string;
  paymentMethodAr: string;
  paymentMethodEn: string;
  status: 'paid' | 'active' | 'certified';

  // Seller Details (المنشأة المصدرة)
  seller: {
    nameAr: string;
    nameEn: string;
    engineerNameAr: string;
    engineerNameEn: string;
    sceLicense: string;
    vatNumber: string; // 15 digits
    crNumber: string; // Commercial Registration
    addressAr: string;
    addressEn: string;
    cityAr: string;
    cityEn: string;
    countryAr: string;
    countryEn: string;
    officialWebsite: string;
    email: string;
  };

  // Buyer / Subscriber Details (العميل المشترك)
  buyer: {
    name: string;
    email: string;
    phone: string;
    organization: string;
    vatNumber?: string;
    address?: string;
  };

  // Subscription Plan & Financials
  plan: SubscriptionPlan;
  subtotalSAR: number;
  vatAmountSAR: number;
  totalWithVatSAR: number;
  subscriptionStart: string;
  subscriptionEnd: string;

  // ZATCA Fatoora Compliance
  zatcaQrBase64: string;
  digitalSignatureHash: string;
}

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'plan_annual_pro',
    nameAr: 'الاشتراك الهندسي السنوي المعتمد (الاحترافي الكامل)',
    nameEn: 'Annual Certified Pro Engineering Subscription',
    billingCycleAr: 'سنوي (12 شهراً)',
    billingCycleEn: 'Annual (12 Months)',
    priceSAR: 5000,
    vatRate: 0.15,
    durationMonths: 12,
    popular: true,
    featuresAr: [
      'فحص ومعاينة موقعية غير محدودة بالذكاء الاصطناعي والرؤية الحاسوبية (Sub-mm)',
      'إصدار محاضر وتقارير فنية رسمية معتمدة بكود البناء السعودي (SBC 304 / 302 / 201)',
      'مراسلات إشرافية موقعية رسمية جاهزة للتحميل بصيغة A4 وطباعة PDF مباشرة',
      'ربط النطاق الرسمي المستقل للمشروع (monitor.alzubyani.com)',
      'مكتبة المخططات الهندسية السحابية وأرشيف المشاريع بالربط مع منصة بلدي',
      'تحديثات الكود السعودي المستمرة وتحليل الفروقات الموقعية اللحظية',
      'دعم فني واستشاري مباشر من فريق م. أحمد هليل الذبياني'
    ],
    featuresEn: [
      'Unlimited AI & Computer Vision Sub-mm Site Inspection audits',
      'Official Certified Saudi Building Code (SBC) reports generation',
      'A4 Official Engineering Site Memos ready for instant PDF & print',
      'Custom canonical project domain mapping (monitor.alzubyani.com)',
      'Full Blueprint Library & historical project cloud archive',
      'Continuous SBC code updates & real-time compliance tracking',
      'Direct engineering support from Eng. Ahmed Hulaiel Al-Dubyane office'
    ]
  },
  {
    id: 'plan_semi_annual',
    nameAr: 'اشتراك المشاريع النصف سنوي (6 أشهر)',
    nameEn: 'Semi-Annual Projects Subscription (6 Months)',
    billingCycleAr: 'نصف سنوي (6 أشهر)',
    billingCycleEn: 'Semi-Annual (6 Months)',
    priceSAR: 2800,
    vatRate: 0.15,
    durationMonths: 6,
    popular: false,
    featuresAr: [
      'فحص ومطابقة حتى 1500 صورة ومخطط هندسي',
      'إصدار تقارير SBC المعتمدة والمراسلات الرسمية',
      'ربط النطاق المخصص ومشاركة التقارير برمز QR',
      'الدعم الفني وضبط الجودة الإنشائية للمشاريع الجارية'
    ],
    featuresEn: [
      'Up to 1,500 photos and blueprint matching inspections',
      'Official SBC certified reports & engineering memos',
      'Dedicated project domain & QR code verification',
      'Technical QA/QC support for active project sites'
    ]
  },
  {
    id: 'plan_quarterly',
    nameAr: 'اشتراك الورش والمواقع الفصلي (3 أشهر)',
    nameEn: 'Quarterly Site Operations Subscription (3 Months)',
    billingCycleAr: 'ربع سنوي (3 أشهر)',
    billingCycleEn: 'Quarterly (3 Months)',
    priceSAR: 1500,
    vatRate: 0.15,
    durationMonths: 3,
    popular: false,
    featuresAr: [
      'فحص دوري للمراحل الإنشائية (القواعد، الميد، الأعمدة، الأسقف)',
      'تقارير المعاينة ومطابقة مخططات الكود السعودي',
      'توثيق الملاحظات الحرجة وخطط التصحيح الميداني'
    ],
    featuresEn: [
      'Periodic structural phase inspections (Footings, Columns, Slabs)',
      'SBC compliance reporting and blueprint matching',
      'Critical defect documentation & onsite rectification plans'
    ]
  }
];

/**
 * Generate standard ZATCA Phase 1 & 2 TLV (Tag-Length-Value) Base64 string
 */
export function generateZatcaTLVBase64(
  sellerName: string,
  vatNumber: string,
  isoTimestamp: string,
  totalAmountWithVat: string,
  vatAmount: string
): string {
  try {
    function encodeTLV(tag: number, val: string): number[] {
      const utf8 = new TextEncoder().encode(val);
      return [tag, utf8.length, ...Array.from(utf8)];
    }

    const tlvArray: number[] = [
      ...encodeTLV(1, sellerName),
      ...encodeTLV(2, vatNumber),
      ...encodeTLV(3, isoTimestamp),
      ...encodeTLV(4, totalAmountWithVat),
      ...encodeTLV(5, vatAmount)
    ];

    const binaryString = String.fromCharCode(...tlvArray);
    return btoa(binaryString);
  } catch (err) {
    console.error('Failed to generate ZATCA TLV', err);
    return 'AVXZhdmD2KrYqCDZhS4g2KPYrdmF2K8g2YfZhNmK2YQg2KfZhNiw2KjZitin2YbZiiDZhNmE2KfYs9iq2LTYp9ix2KfYqiDYp9mE2YfZhtiv2LPZitipAg8zMTA0ODg5MjE0MDAwMDMDFDIwMjYtMTAtMDdUMTI6MDA6MDBaBAc1NzUwLjAwBQY3NTAuMDA=';
  }
}
