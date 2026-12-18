/**
 * Arabic Engineering Language Sanitizer & Normalizer for SBC AI Inspector
 * Ensures 100% Arabic compliance for all technical output, table cells,
 * specifications, and inspection reports, while strictly preserving standard code references
 * and grades (e.g. SBC 304, SBC 302, SBC 201, C25, C30, f'c, 8Φ16).
 */

const PHRASE_REPLACEMENTS: Array<{ regex: RegExp; replacement: string }> = [
  // Exact phrases reported by user
  { regex: /\bAs per standard civil works\b/gi, replacement: 'حسب المواصفات الهندسية المدنية القياسية المعمول بها' },
  { regex: /\bAs per standard\b/gi, replacement: 'حسب المواصفات القياسية المعتمدة' },
  { regex: /\bAccording to standard civil works\b/gi, replacement: 'طبقاً للمواصفات المدنية القياسية' },
  { regex: /\bAccording to standard\b/gi, replacement: 'طبقاً للمواصفات القياسية' },
  { regex: /\bNot applicable\b/gi, replacement: 'غير منطبق' },
  { regex: /\bNot Applicable\b/g, replacement: 'غير منطبق' },
  { regex: /\bN\/A\b/gi, replacement: 'غير منطبق' },
  { regex: /\bNA\b/g, replacement: 'غير منطبق' },
  { regex: /\bNone\b/gi, replacement: 'لا يوجد' },
  { regex: /\bNo notes\b/gi, replacement: 'لا توجد ملاحظات إضافية' },
  { regex: /\bNo deviation\b/gi, replacement: 'لا يوجد انحراف - مطابق تماماً' },
  { regex: /\bMatching\b/gi, replacement: 'مطابق تماماً للمواصفات' },
  { regex: /\bMatch\b/gi, replacement: 'مطابق' },
  { regex: /\bMinor deviation\b/gi, replacement: 'تفاوت طفيف مسموح' },
  { regex: /\bMajor discrepancy\b/gi, replacement: 'انحراف وتعارض جسيم' },
  { regex: /\bExecution variance\b/gi, replacement: 'تفاوت تنفيذي مسموح' },
  { regex: /\bBlueprint design error\b/gi, replacement: 'خطأ تصميمي بالمخطط' },
  { regex: /\bDouble violation\b/gi, replacement: 'مخالفة مزدوجة (كود + مخطط)' },
  { regex: /\bNon[- ]compliant\b/gi, replacement: 'غير مطابق لكود البناء السعودي' },
  { regex: /\bCompliant\b/gi, replacement: 'مطابق للاشتراطات' },
  { regex: /\bApproved\b/gi, replacement: 'معتمد' },
  { regex: /\bRejected\b/gi, replacement: 'مرفوض' },
  { regex: /\bCritical\b/gi, replacement: 'حرج' },
  { regex: /\bMedium\b/gi, replacement: 'متوسط' },
  { regex: /\bMinor\b/gi, replacement: 'بسيط' },
  { regex: /\bPending\b/gi, replacement: 'معلق قيد المعالجة' },
  { regex: /\bAs-Built\b/gi, replacement: 'الواقع الميداني المنفذ' },
  { regex: /\bAs built\b/gi, replacement: 'الواقع الميداني المنفذ' },
  { regex: /\bDesign spec\b/gi, replacement: 'المواصفة التصميمية بالمخطط' },
  { regex: /\bDesign\b/gi, replacement: 'المخطط التصميمي' },
  { regex: /\bClear cover\b/gi, replacement: 'الغطاء الخرساني الصافي' },
  { regex: /\bConcrete cover\b/gi, replacement: 'الغطاء الخرساني' },
  { regex: /\bLap splice\b/gi, replacement: 'وصلة التراكب' },
  { regex: /\bLap Splice\b/gi, replacement: 'وصلة التراكب' },
  { regex: /\bStirrups\b/gi, replacement: 'الكانات والروابط' },
  { regex: /\bTies\b/gi, replacement: 'الروابط والكانات' },
  { regex: /\bRebar\b/gi, replacement: 'حديد التسليح' },
  { regex: /\bReinforcement\b/gi, replacement: 'التسليح الإنشائي' },
  { regex: /\bSection dimensions\b/gi, replacement: 'أبعاد المقطع الهندسي' },
  { regex: /\bDimensions\b/gi, replacement: 'الأبعاد الهندسية' },
  { regex: /\bTolerance\b/gi, replacement: 'التفاوت المسموح نظاماً' },
  { regex: /\bTolerances\b/gi, replacement: 'حدود التفاوت المسموحة' },
  { regex: /\bDeficit\b/gi, replacement: 'عجز بمقدار' },
  { regex: /\bVariance\b/gi, replacement: 'نسبة الانحراف' },
  { regex: /\bDeviation\b/gi, replacement: 'انحراف' },
  { regex: /\bPhoto: Calibrated visual measurement\b/gi, replacement: 'الصورة: قياس بصري بالمعايرة الميدانية الرقمية' },
  { regex: /\bPhoto: Visual inspection\b/gi, replacement: 'الصورة: فحص بصري ميداني' },
  { regex: /\bPhoto:\b/gi, replacement: 'الصورة:' },
  { regex: /\bBlueprint:\b/gi, replacement: 'المخطط:' },
  { regex: /\bCode:\b/gi, replacement: 'الكود:' },
  { regex: /\bReinforced Concrete\b/gi, replacement: 'خرسانة مسلحة' },
  { regex: /\bPost-Formwork Removal\b/gi, replacement: 'مرحلة ما بعد فك الشدات' },
  { regex: /\bVisual Structural Inspection\b/gi, replacement: 'تقرير فحص بصري إنشائي' },
  { regex: /\bStandard civil works\b/gi, replacement: 'الأعمال الإنشائية القياسية' },
  { regex: /\bIn accordance with SBC\b/gi, replacement: 'بموجب كود البناء السعودي' },
  { regex: /\bIn accordance with\b/gi, replacement: 'بموجب' },
  { regex: /\bPer SBC\b/gi, replacement: 'بموجب كود SBC' },
  { regex: /\bSatisfactory\b/gi, replacement: 'مرضي ومطابق' },
  { regex: /\bAcceptable\b/gi, replacement: 'مقبول' },
  { regex: /\bUnacceptable\b/gi, replacement: 'غير مقبول' },
  { regex: /\bDefect\b/gi, replacement: 'عيب إنشائي' },
  { regex: /\bDefects\b/gi, replacement: 'عيوب إنشائية' },
  { regex: /\bHoneycombing\b/gi, replacement: 'تعشيش خرساني' },
  { regex: /\bSpalling\b/gi, replacement: 'تقشر خرساني' },
  { regex: /\bCracks\b/gi, replacement: 'شروخ وتصدعات' },
  { regex: /\bCrack\b/gi, replacement: 'شرخ' },
  { regex: /\bEstimated from image\b/gi, replacement: 'مقاس من الصورة تقريبي' },
  { regex: /\bApproximate\b/gi, replacement: 'تقريبي' },
  { regex: /\bmm\b/g, replacement: 'ملم' },
  { regex: /\bcm\b/g, replacement: 'سم' },
];

const EMOJI_STRIP_REGEX =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2194}-\u{21AA}\u{231A}-\u{23FF}\u{25AA}-\u{25FE}\u{2600}-\u{2712}\u{2714}-\u{27BF}\u{2934}-\u{2935}\u{2B05}-\u{2B55}\u{FE0F}\u{200D}]/gu;

/**
 * Strip all decorative Unicode emojis while preserving engineering symbols (°, ±, ×, Φ, ², ³, ✓).
 */
export function stripEmojis(text: string | null | undefined): string {
  if (!text || typeof text !== 'string') return text || '';
  return text.replace(EMOJI_STRIP_REGEX, '').replace(/[ \t]{2,}/g, ' ').trim();
}

/**
 * Sanitize any string to strip decorative emojis and replace English boilerplate phrases with crisp Arabic engineering terms.
 */
export function sanitizeArabicString(text: string | null | undefined): string {
  if (!text || typeof text !== 'string') return text || '';
  let result = stripEmojis(text);
  for (const { regex, replacement } of PHRASE_REPLACEMENTS) {
    result = result.replace(regex, replacement);
  }
  return result;
}

/**
 * Recursively walk an object/array and sanitize all string values into clean Arabic.
 */
export function sanitizeObjectToArabic<T>(obj: T): T {
  if (!obj || typeof obj !== 'object') {
    if (typeof obj === 'string') {
      return sanitizeArabicString(obj) as unknown as T;
    }
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeObjectToArabic(item)) as unknown as T;
  }

  const result: any = {};
  for (const key of Object.keys(obj as any)) {
    const val = (obj as any)[key];
    if (typeof val === 'string') {
      // Don't sanitize internal keys/IDs/enums that affect programmatic logic & UI badges
      if (
        key === 'id' ||
        key === 'status' ||
        key === 'severity' ||
        key === 'verificationStatus' ||
        key === 'blueprintComparisonCategory' ||
        key === 'inspectionMode' ||
        key === 'rectificationStatus' ||
        key === 'priority' ||
        key === 'elementType' ||
        key === 'role' ||
        key === 'asBuiltVsDesignDecision' ||
        key === 'mimeType' ||
        key === 'imageUrl' ||
        key === 'blueprintImageUrl' ||
        key === 'viewMode' ||
        key === 'type' ||
        key === 'barcodeCode' ||
        key === 'capturedMapSnapshot' ||
        key === 'capturedOverlayUrl' ||
        key === 'capturedCompositeImage' ||
        key === 'color' ||
        key === 'updatedAt' ||
        key === 'createdAt'
      ) {
        result[key] = val;
      } else {
        result[key] = sanitizeArabicString(val);
      }
    } else if (typeof val === 'object' && val !== null) {
      result[key] = sanitizeObjectToArabic(val);
    } else {
      result[key] = val;
    }
  }
  return result;
}

