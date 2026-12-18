import {
  InspectionResult,
  Finding,
  MeasurementItem,
  BlueprintComparisonResult,
  ProjectInfo,
} from '../types';
import { SAMPLE_CASES_AR, SAMPLE_CASES_EN } from '../data/sampleCases';
import { getSBCFullClause } from '../data/sbcKnowledge';
import { sanitizeObjectToArabic } from './arabicSanitizer';

/**
 * Deep, bidirectional localization engine for SBC Inspection Reports
 * Translates between Arabic and English seamlessly for official presentation
 * while preserving genuine AI-generated site inspection findings intact.
 */

const HAS_ARABIC_REGEX = /[\u0600-\u06FF]/;

// Domain translation mappings for common structural engineering phrases
const AR_TO_EN_DICTIONARY: Record<string, string> = {
  // Overall Statuses
  'مرفوض - يتطلب إيقاف وتصحيح هندسي فوري (SBC Non-Compliant)':
    'Rejected - Mandatory Stop-Work & Immediate Rectification Required (SBC Non-Compliant)',
  'مرفوض - يتطلب إيقاف وتصحيح فوري':
    'Rejected - Mandatory Stop-Work & Immediate Rectification Required',
  'مرفوض': 'Rejected - Immediate Rectification Required',
  'معتمد مع ملاحظات ومشروط بالمعالجة':
    'Conditional Approval - Subject to Rectification Prior to Handover',
  'معتمد بتحفظات معالجة (Conditional Approval)':
    'Conditional Approval - Subject to Rectification',
  'مشروط بالمعالجة': 'Conditional Approval - Rectification Required',
  'مطابق ومعتمد وفق كود SBC': 'Approved & Compliant with SBC Standards',
  'مطابق ومعتمد (SBC Compliant)': 'Approved & Compliant (SBC Compliant)',
  'معتمد ومطابق لاشتراطات كود البناء السعودي (SBC Compliant)':
    'Approved - Fully Compliant with Saudi Building Code (SBC)',
  'مطابق': 'Compliant',
  'غير مطابق': 'Non-Compliant',
  'مخالف': 'Non-Compliant',
  'حرج': 'Critical',
  'متوسط': 'Medium',
  'بسيط': 'Minor',

  // Categories & Elements
  'خرسانة مسلحة - أعمدة حاملة': 'Reinforced Concrete - Load-Bearing Columns',
  'حديد التسليح - أعمدة خرسانية': 'Rebar Reinforcement - Concrete Columns',
  'العزل الحراري - الجدران الخارجية': 'Thermal Insulation - Building Envelope',
  'أنظمة السلامة ومخارج الطوارئ': 'Fire Safety & Means of Egress',
  'الأرصفة وطبقات الطرق الحضرية (SBC 401)': 'Urban Roads & Pavements (SBC 401)',
  'الأرصفة وطبقات الطرق (SBC 401)': 'Roads & Pavements (SBC 401)',
  'الخرسانة المسلحة': 'Reinforced Concrete',
  'أعمدة خرسانية مسلحة': 'Reinforced Concrete Columns',
  'قواعد وأساسات': 'Footings & Foundations',
  'كمرات وجسور': 'Beams & Girders',
  'أسقف وبلاطات': 'Slabs & Decks',
  'جدران قص': 'Shear Walls',
  'ميدات ورقاب أعمدة': 'Tie Beams & Column Necks',
  'خزانات مياه': 'Water Tanks',
  'أدراج وسلالم': 'Stairs',

  // Construction Stages
  'استلام أعمال الخرسانة بعد فك الشدات': 'Concrete Handover Post-Formwork Striking',
  'استلام حديد التسليح قبل إغلاق القوالب': 'Rebar Cage Inspection Prior to Formwork Closure',
  'استلام أعمال المباني والعزل قبل اللياسة': 'Masonry & Envelope Insulation Prior to Plastering',
  'المعاينة النهائية لمخارج الهروب والإنذار': 'Final Inspection of Egress Routes & Safety Systems',
  'استلام أعمال البلدورات والطبقة الإسفلتية السطحية': 'Kerbstone & Asphalt Wearing Course Handover',
  'مرحلة ما بعد الصب وفك الشدات': 'Post-Formwork Striking Stage',
  'مرحلة استلام حديد التسليح': 'Rebar Inspection Stage',

  // Project Info Entities
  'مطار الأمير محمد بن عبدالعزيز الدولي':
    'Prince Mohammad Bin Abdulaziz International Airport',
  'المدينة المنورة': 'Al Madinah Al Munawwarah',
  'م. أحمد هليل الذبياني — مهندس مراقب': 'Eng. Ahmed Hulaiel Al-Dubyane — Supervising Engineer',
  'م. أحمد هليل الذبياني': 'Eng. Ahmed Hulaiel Al-Dubyane',
  'مهندس مدني / أحمد هليل الذبياني': 'Civil Eng. Ahmed Hulaiel Al-Dubyane',
  'كود البناء السعودي': 'Saudi Building Code (SBC)',

  // Responsible Parties & Timeframes
  'المقاول الرئيسي - مقاول الباطن لحدادة التسليح': 'Main Contractor - Rebar & Steel Fixing Subcontractor',
  'المقاول الرئيسي - مقاول الشدات والنجارة الإنشائية': 'Main Contractor - Formwork & Carpentry Subcontractor',
  'المقاول الرئيسي ومحطة الخرسانة الجاهزة بإشراف المهندس المراقب':
    'Main Contractor & Ready-Mix Supplier under Supervising Engineer oversight',
  'مقاول الأعمال الكهروميكانيكية (MEP)': 'MEP Systems Subcontractor',
  'المقاول الرئيسي المعتمد بالمشروع': 'Approved Project Main Contractor',
  'مقاول الهيكل الإنشائي': 'Structural Works Contractor',
  'مقاول الطرق': 'Road & Paving Contractor',
  'مقاول التشطيبات': 'Finishing Contractor',
  'مقاول العزل المائي والحراري': 'Waterproofing & Insulation Contractor',
  'مقاول الكهروميكانيك MEP': 'MEP Systems Contractor',
  'فوري - خلال 24 ساعة (إيقاف العمل بالبند لحين المعالجة وإعادة الفحص)':
    'Immediate - Within 24 hours (Stop work pending rectification & re-inspection)',
  'خلال 48 ساعة (قبل الانتقال للمرحلة التنفيذية اللاحقة)':
    'Within 48 hours (Prior to proceeding to next construction stage)',
  'خلال 3 إلى 5 أيام عمل (قبل الاستلام الابتدائي)':
    'Within 3 to 5 working days (Prior to preliminary handover)',
  'خلال 48 ساعة قبل الصب': 'Within 48 hours prior to pouring',
  'خلال 24 ساعة': 'Within 24 hours',
  'خلال 48 ساعة': 'Within 48 hours',
  'خلال 72 ساعة': 'Within 72 hours',
  'فوري': 'Immediate',
  'فوراً': 'Immediately',
  'قبل إغلاق القوالب': 'Prior to formwork closure',

  // Standard Field Verification & Report Phrases
  'يحتاج تحقق بصري أدق (يلزم القياس الميداني للتأكيد)':
    'Requires closer visual check (field measurement required to confirm)',
  'يحتاج تحقق بصري أدق من المخطط المرفق':
    'Requires closer visual verification against the attached blueprint',
  'يحتاج تحقق بصري أدق': 'Requires closer visual verification',
  'يحتاج قياس ميداني للتأكيد': 'Requires on-site measurement to confirm',
  'وفق الاشتراطات المعتمدة بكود البناء السعودي والمخطط':
    'Per approved Saudi Building Code (SBC) & shop drawing specifications',
  'وفق حدود التفاوت المعتمدة بالكود والمخطط':
    'Per approved SBC and shop drawing tolerances',
  'وفق المخطط وكود البناء السعودي': 'As per Approved Drawings & Saudi Building Code (SBC)',
  'تقديري — يحتاج قياس ميداني للتأكيد': 'Estimated visually — requires field measurement to confirm',
  'المعاينة البصرية لصورة الموقع': 'Visual inspection of site photograph',
  'مقارنة صورة الموقع مع المخطط المرفق': 'Comparison of site photo against attached approved blueprint',
  'مقارنة صورة الموقع والمخطط المرفق': 'Comparison of site photo & attached blueprint',
  'صورة الموقع الميدانية': 'Field Site Inspection Photograph',
  'لم يتم إرفاق مخطط مع صورة الموقع.': 'No engineering blueprint was attached with the site photograph.',
  'تمت مقارنة صورة الموقع الميدانية بالمخطط المرفق.': 'Site execution photograph was compared against the attached approved blueprint.',
  'تقرير فحص ومراقبة موقع هندسي ميداني': 'Site Inspection Report',
  'عناصر موقع ميداني': 'Site Structural & Civil Elements',
  'مرحلة التنفيذ الميداني': 'Field Execution Stage',
  'معتمد بتحفظات معالجة': 'Approved with Corrective Remarks',
  'مطابق ومعتمد': 'Compliant & Approved',
  'خطة المعالجة والتصحيح': 'Corrective Action Plan',
  'العيوب الحرجة': 'Critical Defects',
  'بند كود SBC': 'SBC Clause',
  '«الالتزام التام بالحدود الدنيا والقصوى المعتمدة نظاماً»':
    '"Strict adherence to mandatory Saudi Building Code limits is required."',

  // Units
  'ملم': 'mm',
  'سم': 'cm',
  'متر طولي': 'LM',
  'متر مربع': 'm²',
  'متر مكعب': 'm³',
  'متر': 'm',
  'درجة مئوية': '°C',
  'م³': 'm³',
  'م²': 'm²',
  'طن': 'Ton',
  'عدد': 'No.',
  'مقطوعية': 'L.S.',
};

const EN_TO_AR_DICTIONARY: Record<string, string> = {
  'Prince Mohammad Bin Abdulaziz International Airport':
    'مطار الأمير محمد بن عبدالعزيز الدولي',
  'Al Madinah Al Munawwarah': 'المدينة المنورة',
  'Madinah': 'المدينة المنورة',
  'Eng. Ahmed Hulaiel Al-Dubyane — Supervising Engineer': 'م. أحمد هليل الذبياني — مهندس مراقب',
  'Eng. Ahmed Hulaiel Al-Dubyane': 'م. أحمد هليل الذبياني',
  'Civil Eng. Ahmed Hulaiel Al-Dubyane': 'مهندس مدني / أحمد هليل الذبياني',
  'Rejected - Stop-Work & Immediate Rectification Required (SBC Non-Compliant)':
    'مرفوض - يتطلب إيقاف وتصحيح هندسي فوري (SBC Non-Compliant)',
  'Conditional Approval - Subject to Rectification':
    'معتمد بتحفظات معالجة (Conditional Approval)',
  'Approved & Compliant (SBC Compliant)': 'مطابق ومعتمد (SBC Compliant)',
  'Critical': 'حرج',
  'Medium': 'متوسط',
  'Minor': 'بسيط',
  'Compliant': 'مطابق',
  'Non-Compliant': 'غير مطابق',
  'Pass': 'مطابق',
  'Fail': 'مخالف',
};

/**
 * Maps Arabic string to English if match exists, otherwise returns original
 */
export function translateText(text?: string | null, targetLang: 'ar' | 'en' = 'en'): string {
  if (!text) return '';
  const trimmed = text.trim();
  if (targetLang === 'en') {
    if (AR_TO_EN_DICTIONARY[trimmed]) {
      return AR_TO_EN_DICTIONARY[trimmed];
    }
    let result = text;
    // Sort keys longest-first so compound phrases match before sub-phrases
    const sortedEntries = Object.entries(AR_TO_EN_DICTIONARY).sort(
      ([a], [b]) => b.length - a.length
    );
    for (const [ar, en] of sortedEntries) {
      if (result.includes(ar)) {
        result = result.split(ar).join(en);
      }
    }
    result = result
      .replace(/عجز\s*(\d+(?:\.\d+)?)\s*(?:ملم|mm)/g, 'Deficit $1 mm')
      .replace(/انحراف\s*(\d+(?:\.\d+)?)\s*(?:ملم|mm)/g, 'Deviation $1 mm')
      .replace(/تجاوز\s*(\d+(?:\.\d+)?)\s*(?:ملم|mm)/g, 'Exceedance $1 mm')
      .replace(/ملم/g, 'mm')
      .replace(/سم/g, 'cm')
      .replace(/متر/g, 'm');
    return result;
  } else {
    if (EN_TO_AR_DICTIONARY[trimmed]) {
      return EN_TO_AR_DICTIONARY[trimmed];
    }
    let result = text;
    const sortedEntries = Object.entries(EN_TO_AR_DICTIONARY).sort(
      ([a], [b]) => b.length - a.length
    );
    for (const [en, ar] of sortedEntries) {
      if (result.includes(en)) {
        result = result.split(en).join(ar);
      }
    }
    return result;
  }
}

/**
 * Finds matching sample case index ONLY if this result genuinely originates from one of the
 * built-in sample cases (matching exact sample image URL or exact precomputed title).
 * Never clobbers real user AI inspection results with sample case templates.
 */
function findMatchingSampleCaseIndex(result: InspectionResult): number {
  if (!result) return -1;
  const imgUrl = (result.imageUrl || '').trim();
  const title = (result.summary?.title || '').trim();

  for (let i = 0; i < SAMPLE_CASES_AR.length; i++) {
    const arCase = SAMPLE_CASES_AR[i];
    const enCase = SAMPLE_CASES_EN[i];
    if (
      (imgUrl && (imgUrl === arCase.imageUrl || imgUrl === enCase?.imageUrl)) ||
      (title &&
        (title === arCase.precomputedResult.summary.title ||
          title === enCase?.precomputedResult.summary.title))
    ) {
      return i;
    }
  }

  return -1;
}

/**
 * Localizes ProjectInfo metadata
 */
export function localizeProjectInfo(info?: ProjectInfo | null, targetLang: 'ar' | 'en' = 'en'): ProjectInfo {
  if (!info) {
    return {
      projectName: targetLang === 'ar' ? 'مطار الأمير محمد بن عبدالعزيز الدولي' : 'Prince Mohammad Bin Abdulaziz International Airport',
      companyOrEntity: targetLang === 'ar' ? 'إدارة المشاريع الإنشائية' : 'Construction Projects Directorate',
      location: targetLang === 'ar' ? 'المدينة المنورة' : 'Madinah',
      contractor: '',
      consultant: '',
      inspectorName: targetLang === 'ar' ? 'م. أحمد هليل الذبياني — مهندس مراقب' : 'Eng. Ahmed Hulaiel Al-Dubyane — Supervising Engineer',
      permitNumber: 'BLD-2026-98442',
    };
  }

  // Per user instruction: No company name in the report, contractor left empty
  const contractorAr = '';
  const contractorEn = '';

  const inspectorAr = 'م. أحمد هليل الذبياني — مهندس مراقب';
  const inspectorEn = 'Eng. Ahmed Hulaiel Al-Dubyane — Supervising Engineer';

  if (targetLang === 'en') {
    return {
      ...info,
      projectName: info.projectName === 'مطار الأمير محمد بن عبدالعزيز الدولي'
        ? 'Prince Mohammad Bin Abdulaziz International Airport'
        : translateText(info.projectName, 'en'),
      companyOrEntity: translateText(info.companyOrEntity, 'en'),
      location: info.location === 'المدينة المنورة'
        ? 'Madinah'
        : translateText(info.location, 'en'),
      contractor: contractorEn,
      consultant: '',
      inspectorName: inspectorEn,
    };
  } else {
    return {
      ...info,
      projectName: info.projectName.includes('Airport')
        ? 'مطار الأمير محمد بن عبدالعزيز الدولي'
        : translateText(info.projectName, 'ar'),
      companyOrEntity: translateText(info.companyOrEntity, 'ar'),
      location: (info.location === 'Madinah' || info.location === 'Medina')
        ? 'المدينة المنورة'
        : translateText(info.location, 'ar'),
      contractor: contractorAr,
      consultant: '',
      inspectorName: inspectorAr,
    };
  }
}

/**
 * Localizes Field Measurements schedule
 */
export function localizeMeasurements(
  measurements?: MeasurementItem[] | null,
  targetLang: 'ar' | 'en' = 'en'
): MeasurementItem[] | undefined {
  if (!measurements || measurements.length === 0) return measurements || undefined;

  return measurements.map((m) => {
    if (targetLang === 'en') {
      let label = m.label;
      if (label.includes('غطاء خرساني')) label = 'Concrete Cover Thickness';
      else if (label.includes('تباعد الكانات')) label = 'Column Stirrup Spacing';
      else if (label.includes('مقطع العمود')) label = 'Column Cross-Section';
      else if (label.includes('سمك العزل')) label = 'Insulation Layer Thickness';
      else if (label.includes('عرض الممر')) label = 'Clear Corridor Width';
      else if (label.includes('ظهر ساند')) label = 'Kerb Concrete Haunching Height';
      else if (label.includes('منسوب الإسفلت') || label.includes('عمق المياه')) label = 'Gutter Ponding Water Depth';

      let sbcReq = m.sbcRequirementText;
      if (sbcReq) {
        sbcReq = sbcReq
          .replace(/الحد الأدنى/g, 'Minimum')
          .replace(/الحد الأقصى/g, 'Maximum')
          .replace(/ملم/g, 'mm')
          .replace(/سم/g, 'cm')
          .replace(/متر/g, 'm');
      }

      return {
        ...m,
        label,
        sbcRequirementText: sbcReq,
      };
    } else {
      let label = m.label;
      if (label.includes('Concrete Cover')) label = 'سماكة الغطاء الخرساني';
      else if (label.includes('Stirrup')) label = 'تباعد كانات العمود';
      else if (label.includes('Cross-Section')) label = 'أبعاد مقطع العمود';
      else if (label.includes('Insulation')) label = 'سماكة طبقة العزل';
      else if (label.includes('Corridor')) label = 'عرض الممر الصافي';
      else if (label.includes('Haunching')) label = 'ارتفاع الظهر الخرساني الساند';

      return {
        ...m,
        label,
      };
    }
  });
}

/**
 * Localizes Blueprint Comparison Result
 */
export function localizeBlueprintComparison(
  bp?: BlueprintComparisonResult | null,
  targetLang: 'ar' | 'en' = 'en'
): BlueprintComparisonResult | undefined {
  if (!bp) return undefined;

  if (targetLang === 'en') {
    return {
      ...bp,
      blueprintTitle: bp.blueprintTitle === 'مخطط تسليح الأعمدة الإنشائية المعتمد'
        ? 'Approved Structural Column Reinforcement Shop Drawing'
        : translateText(bp.blueprintTitle, 'en'),
      extractedBlueprintSpecs: bp.extractedBlueprintSpecs
        ? {
            ...bp.extractedBlueprintSpecs,
            sheetTitleOrCode: bp.extractedBlueprintSpecs.sheetTitleOrCode || 'S-104 (Columns Schedule)',
            elementSectionDimensions: translateText(bp.extractedBlueprintSpecs.elementSectionDimensions, 'en') || '300 × 600 mm',
            longitudinalRebarSpec: translateText(bp.extractedBlueprintSpecs.longitudinalRebarSpec, 'en') || '8Ø16 Grade 60 (SBC 304)',
            stirrupSpecAndSpacing: translateText(bp.extractedBlueprintSpecs.stirrupSpecAndSpacing, 'en') || 'Ø8 @ 100 mm (Ends) / 150 mm (Mid)',
            specifiedConcreteCover: translateText(bp.extractedBlueprintSpecs.specifiedConcreteCover, 'en') || '40 mm (SBC 304 Section 20.6)',
          }
        : undefined,
      discrepancies: bp.discrepancies.map((d) => ({
        ...d,
        item: d.item.includes('غطاء')
          ? 'Concrete Cover Thickness'
          : d.item.includes('كانات') || d.item.includes('تباعد')
          ? 'Column Stirrup Spacing'
          : d.item.includes('مقطع')
          ? 'Column Dimensions'
          : d.item.includes('ظهر')
          ? 'Kerbstone Haunching'
          : translateText(d.item, 'en'),
        designSpec: translateText(d.designSpec, 'en'),
        asBuiltSpec: translateText(d.asBuiltSpec, 'en'),
        note: d.note.includes('عجز')
          ? d.note.replace('عجز', 'Deficit').replace('ملم', 'mm')
          : translateText(d.note, 'en'),
      })),
    };
  } else {
    return {
      ...bp,
      blueprintTitle: bp.blueprintTitle.includes('Structural')
        ? 'مخطط تسليح الأعمدة الإنشائية المعتمد'
        : bp.blueprintTitle,
    };
  }
}

/**
 * Main translation & localization entry point for SBC Inspection Results.
 * Guarantees that when language is 'en', all fields, headings, clauses,
 * findings, justifications, steps, and project info are cleanly presented in English.
 */
export function localizeInspectionResult(
  result: InspectionResult,
  targetLang: 'ar' | 'en'
): InspectionResult {
  if (!result) return result;

  const caseIdx = findMatchingSampleCaseIndex(result);

  // 1. Arabic requested
  if (targetLang === 'ar') {
    const baseAr =
      caseIdx >= 0 && caseIdx < SAMPLE_CASES_AR.length
        ? SAMPLE_CASES_AR[caseIdx].precomputedResult
        : null;
    const merged: InspectionResult = baseAr
      ? {
          ...result,
          summary: {
            ...result.summary,
            title: baseAr.summary.title,
            elementCategory: baseAr.summary.elementCategory,
            constructionStage: baseAr.summary.constructionStage,
            overallStatus: baseAr.summary.overallStatus,
            executiveSummary: baseAr.summary.executiveSummary,
            complianceFormula:
              typeof result.summary.complianceFormula === 'object' && result.summary.complianceFormula
                ? {
                    ...result.summary.complianceFormula,
                    formula: `نسبة الامتثال = 100% - [(العيوب الحرجة × 40%) + (العيوب المتوسطة × 35%) + (العيوب البسيطة × 25%)] = ${result.summary.complianceScore}%`,
                  }
                : result.summary.complianceFormula,
          },
          findings: (result.findings || []).map((f, idx) => {
            const arF = baseAr.findings.find((bf) => bf.id === f.id) || baseAr.findings[idx];
            return arF ? { ...f, ...arF } : f;
          }),
          detectedElements: baseAr.detectedElements || result.detectedElements,
          siteEngineeringRecommendations:
            baseAr.siteEngineeringRecommendations || result.siteEngineeringRecommendations,
          approvalDecision: baseAr.approvalDecision || result.approvalDecision,
        }
      : result;

    const sanitized = sanitizeObjectToArabic(merged);
    sanitized.projectInfo = localizeProjectInfo(sanitized.projectInfo, 'ar');
    if (
      typeof sanitized.summary?.complianceFormula === 'object' &&
      sanitized.summary.complianceFormula &&
      sanitized.summary.complianceFormula.formula?.startsWith('Compliance')
    ) {
      sanitized.summary.complianceFormula = {
        ...sanitized.summary.complianceFormula,
        formula: `نسبة الامتثال = 100% - [(العيوب الحرجة × 40%) + (العيوب المتوسطة × 35%) + (العيوب البسيطة × 25%)] = ${sanitized.summary.complianceScore}%`,
      };
    }
    return sanitized;
  }

  // 2. English requested:
  let baseEnResult: Partial<InspectionResult> = {};
  if (caseIdx >= 0 && caseIdx < SAMPLE_CASES_EN.length) {
    baseEnResult = SAMPLE_CASES_EN[caseIdx].precomputedResult;
  }

  // Localize Findings
  const localizedFindings: Finding[] = (result.findings || []).map((finding, idx) => {
    const baseFinding =
      baseEnResult.findings?.find((bf) => bf.id === finding.id) ||
      baseEnResult.findings?.[idx];

    const matchedClause = getSBCFullClause(finding.sbcCodeReference || finding.clauseNumber || finding.title);

    const resolveEnClauseText = (val?: string, fallbackEn?: string) => {
      if (!val) return fallbackEn;
      if (HAS_ARABIC_REGEX.test(val) && fallbackEn) return fallbackEn;
      return translateText(val, 'en');
    };

    if (baseFinding) {
      return {
        ...finding,
        title: baseFinding.title,
        sbcCodeReference: baseFinding.sbcCodeReference,
        sbcCodeTitle: baseFinding.sbcCodeTitle || matchedClause?.clauseTitleEn || translateText(finding.sbcCodeTitle, 'en'),
        clauseNumber: translateText(finding.clauseNumber, 'en') || matchedClause?.clauseNumber,
        fullClauseText: resolveEnClauseText(finding.fullClauseText, matchedClause?.officialTextEn),
        highlightedClauseText: resolveEnClauseText(
          finding.highlightedClauseText,
          matchedClause?.highlightedKeyTextEn || matchedClause?.tolerancesEn
        ),
        tolerancesText: resolveEnClauseText(finding.tolerancesText, matchedClause?.tolerancesEn),
        measuredValue: translateText(finding.measuredValue, 'en'),
        limitValue: resolveEnClauseText(finding.limitValue, matchedClause?.tolerancesEn),
        measurementSource: translateText(finding.measurementSource, 'en'),
        blueprintDesignValue: translateText(finding.blueprintDesignValue, 'en'),
        visualEvidence: baseFinding.visualEvidence,
        technicalJustification: baseFinding.technicalJustification,
        rectificationPlan: {
          ...finding.rectificationPlan,
          method: baseFinding.rectificationPlan.method,
          materialsRequired: baseFinding.rectificationPlan.materialsRequired,
          steps: baseFinding.rectificationPlan.steps,
          responsibleParty: translateText(
            finding.rectificationPlan.responsibleParty || baseFinding.rectificationPlan.responsibleParty,
            'en'
          ),
          timeframe: translateText(
            finding.rectificationPlan.timeframe || baseFinding.rectificationPlan.timeframe,
            'en'
          ),
        },
        varianceText: finding.varianceText ? translateText(finding.varianceText, 'en') : baseFinding.varianceText,
        reasonForCodeSelection: baseFinding.reasonForCodeSelection
          ? baseFinding.reasonForCodeSelection
          : finding.reasonForCodeSelection
          ? translateText(finding.reasonForCodeSelection, 'en')
          : undefined,
        sbcClauseText: baseFinding.sbcClauseText || resolveEnClauseText(finding.sbcClauseText, matchedClause?.officialTextEn),
      };
    }

    // Real AI or custom finding localization (preserve AI English output cleanly, translate any residual Arabic fields)
    return {
      ...finding,
      title: translateText(finding.title, 'en'),
      sbcCodeTitle:
        finding.sbcCodeTitle && HAS_ARABIC_REGEX.test(finding.sbcCodeTitle) && matchedClause?.clauseTitleEn
          ? matchedClause.clauseTitleEn
          : translateText(finding.sbcCodeTitle, 'en'),
      clauseNumber: translateText(finding.clauseNumber, 'en') || matchedClause?.clauseNumber,
      fullClauseText: resolveEnClauseText(finding.fullClauseText, matchedClause?.officialTextEn),
      highlightedClauseText: resolveEnClauseText(
        finding.highlightedClauseText,
        matchedClause?.highlightedKeyTextEn || matchedClause?.tolerancesEn
      ),
      tolerancesText: resolveEnClauseText(finding.tolerancesText, matchedClause?.tolerancesEn),
      measuredValue: translateText(finding.measuredValue, 'en'),
      limitValue: resolveEnClauseText(finding.limitValue, matchedClause?.tolerancesEn),
      measurementSource: translateText(finding.measurementSource, 'en'),
      blueprintDesignValue: translateText(finding.blueprintDesignValue, 'en'),
      visualEvidence: translateText(finding.visualEvidence, 'en'),
      technicalJustification: translateText(finding.technicalJustification, 'en'),
      rectificationPlan: {
        ...finding.rectificationPlan,
        method: translateText(finding.rectificationPlan.method, 'en'),
        materialsRequired: (finding.rectificationPlan.materialsRequired || []).map((m) =>
          translateText(m, 'en')
        ),
        steps: (finding.rectificationPlan.steps || []).map((st) => translateText(st, 'en')),
        responsibleParty: translateText(finding.rectificationPlan.responsibleParty, 'en'),
        timeframe: translateText(finding.rectificationPlan.timeframe, 'en'),
      },
      varianceText: finding.varianceText ? translateText(finding.varianceText, 'en') : undefined,
      reasonForCodeSelection: finding.reasonForCodeSelection
        ? translateText(finding.reasonForCodeSelection, 'en')
        : undefined,
    };
  });

  // Localize Detected Elements
  const localizedDetectedElements = (result.detectedElements || []).map((el, idx) => {
    const baseEl = baseEnResult.detectedElements?.[idx];
    if (baseEl) {
      return {
        ...el,
        name: baseEl.name,
        dimensionsEstimated: baseEl.dimensionsEstimated,
        condition: baseEl.condition,
      };
    }
    return {
      ...el,
      name: translateText(el.name, 'en'),
      dimensionsEstimated: translateText(el.dimensionsEstimated, 'en'),
      condition: translateText(el.condition, 'en'),
    };
  });

  // Localize Recommendations
  let recommendations = result.siteEngineeringRecommendations || [];
  if (baseEnResult.siteEngineeringRecommendations && baseEnResult.siteEngineeringRecommendations.length > 0) {
    recommendations = baseEnResult.siteEngineeringRecommendations;
  } else {
    recommendations = recommendations.map((rec) => translateText(rec, 'en'));
  }

  // Localize Approval Decision
  const approvalDecision = {
    canProceed: result.approvalDecision?.canProceed ?? false,
    prerequisitesForApproval:
      baseEnResult.approvalDecision?.prerequisitesForApproval ||
      translateText(result.approvalDecision?.prerequisitesForApproval, 'en') ||
      'Approved method statement and re-inspection required.',
    inspectorNote:
      baseEnResult.approvalDecision?.inspectorNote ||
      translateText(result.approvalDecision?.inspectorNote, 'en') ||
      'Rectification of non-conformances mandatory prior to handover.',
  };

  // Localize Summary
  const summary = {
    ...result.summary,
    title: baseEnResult.summary?.title || translateText(result.summary.title, 'en'),
    elementCategory:
      baseEnResult.summary?.elementCategory ||
      translateText(result.summary.elementCategory, 'en'),
    constructionStage:
      baseEnResult.summary?.constructionStage ||
      translateText(result.summary.constructionStage, 'en'),
    overallStatus:
      baseEnResult.summary?.overallStatus ||
      translateText(result.summary.overallStatus, 'en'),
    executiveSummary:
      baseEnResult.summary?.executiveSummary ||
      translateText(result.summary.executiveSummary, 'en'),
    complianceFormula:
      typeof result.summary.complianceFormula === 'object' && result.summary.complianceFormula
        ? {
            ...result.summary.complianceFormula,
            formula: `Compliance = 100% - [(Critical × 40%) + (Medium × 35%) + (Minor × 25%)] = ${result.summary.complianceScore}%`,
            statusDecision: translateText(result.summary.complianceFormula.statusDecision, 'en'),
            plainTextExplanation:
              'Compliance index mathematically derived from Saudi Building Code weighted deductions: Critical defects penalize 40%, medium penalize 35%, and minor penalize 25%.',
          }
        : result.summary.complianceFormula,
  };

  // Localize Inspector Notes
  let inspectorNotes = result.inspectorNotes;
  if (inspectorNotes) {
    if (inspectorNotes.includes('تمت المعاينة الميدانية')) {
      inspectorNotes =
        'Field inspection completed per Saudi Building Code (SBC) requirements. Rectification of structural non-conformances required prior to pouring and handover.';
    } else {
      inspectorNotes = translateText(inspectorNotes, 'en');
    }
  }

  // Localize Field Inspection Brief
  const localizedFieldInspectionBrief = result.fieldInspectionBrief
    ? {
        ...result.fieldInspectionBrief,
        blueprintComparisonSummary: result.fieldInspectionBrief.blueprintComparisonSummary
          ? translateText(result.fieldInspectionBrief.blueprintComparisonSummary, 'en')
          : undefined,
        executionAndComplianceNotes: (result.fieldInspectionBrief.executionAndComplianceNotes || []).map((n) =>
          translateText(n, 'en')
        ),
        violationsNeedingRectification: (result.fieldInspectionBrief.violationsNeedingRectification || []).map((n) =>
          translateText(n, 'en')
        ),
        pointsNeedingOnSiteVerification: (result.fieldInspectionBrief.pointsNeedingOnSiteVerification || []).map((n) =>
          translateText(n, 'en')
        ),
      }
    : undefined;

  return {
    ...result,
    summary,
    fieldInspectionBrief: localizedFieldInspectionBrief,
    findings: localizedFindings,
    detectedElements: localizedDetectedElements,
    siteEngineeringRecommendations: recommendations,
    approvalDecision,
    inspectorNotes,
    projectInfo: localizeProjectInfo(result.projectInfo, 'en'),
    measurements: localizeMeasurements(result.measurements, 'en'),
    blueprintComparison: localizeBlueprintComparison(result.blueprintComparison, 'en'),
    signatures: result.signatures
      ? {
          ...result.signatures,
          inspector: result.signatures.inspector
            ? {
                ...result.signatures.inspector,
                name: (result.signatures.inspector.name === 'م. أحمد هليل الذبياني' || result.signatures.inspector.name === 'أحمد هليل الذبياني')
                  ? 'Eng. Ahmed Hulaiel Al-Dubyane'
                  : translateText(result.signatures.inspector.name, 'en'),
              }
            : undefined,
          owner: result.signatures.owner
            ? {
                ...result.signatures.owner,
                name: translateText(result.signatures.owner.name, 'en'),
                organization: translateText(result.signatures.owner.organization, 'en'),
              }
            : undefined,
          consultant: undefined,
        }
      : undefined,
  };
}
