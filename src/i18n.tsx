import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export type Language = 'ar' | 'en';

interface Translations {
  [key: string]: {
    ar: string;
    en: string;
  };
}

export const translations: Translations = {
  // Global & Navigation
  appTitle: {
    ar: 'مراقب الموقع الهندسي',
    en: 'Engineering Site Monitor'
  },
  appSubtitle: {
    ar: 'ENGINEERING SITE MONITOR | مهندس مدني / أحمد هليل الذبياني',
    en: 'ENGINEERING SITE MONITOR | Civil Eng. Ahmed Hulaiel Al-Dubyane'
  },
  entityBadge: {
    ar: 'م. أحمد هليل الذبياني',
    en: 'Eng. Ahmed Al-Dubyane'
  },
  navInspector: {
    ar: 'المعاينة البصرية الميدانية',
    en: 'Visual Site Inspection'
  },
  navBlueprint: {
    ar: 'المخطط الهندسي للمنظومة',
    en: 'System Architecture'
  },
  navSBC: {
    ar: 'مستكشف كود SBC',
    en: 'SBC Code Explorer'
  },
  navCertifiedReport: {
    ar: 'التقرير الرسمي المعتمد',
    en: 'Certified Official Report'
  },
  navAboutUs: {
    ar: 'من نحن',
    en: 'About Us'
  },
  navWorkflow: {
    ar: 'آلية العمل',
    en: 'Workflow'
  },
  navOfficialDomain: {
    ar: 'الرابط الرسمي',
    en: 'Official Link'
  },
  langButtonLabel: {
    ar: 'العربية / EN',
    en: 'العربية / EN'
  },
  langActive: {
    ar: 'العربية ',
    en: 'English '
  },
  settings: {
    ar: 'الإعدادات',
    en: 'Settings'
  },
  connectedToGemini: {
    ar: 'متصل بـ Gemini',
    en: 'Gemini Connected'
  },

  // Hero Section
  heroBadge: {
    ar: 'منظومة الرؤية الحاسوبية والذكاء الاصطناعي الإنشائي',
    en: 'AI Computer Vision & Structural Intelligence System'
  },
  heroTitle: {
    ar: 'الفحص الميداني الذكي وكشف العيوب الإنشائية',
    en: 'Smart Site Inspection & Structural Defect Detection'
  },
  heroBullet1: {
    ar: 'التقاط أو رفع صور الموقع الإنشائي وتحديد العناصر الخرسانية والمعدنية والتشطيبات بدقة.',
    en: 'Capture or upload site photos to detect concrete, rebar, masonry, and finishing elements.'
  },
  heroBullet2: {
    ar: 'رصد فوري لعيوب الصب، صدأ وتثبيت حديد التسليح، وفواصل التمدد، مع بيان المرجع النظامي لكود SBC.',
    en: 'Instant detection of honeycombing, rebar corrosion, and joints with exact SBC code references.'
  },
  heroBullet3: {
    ar: 'توليد خطة المعالجة الهندسية والاشتراطات الفنية اللازمة لاعتماد إذن الصب والاستلام.',
    en: 'Generate engineering rectification plans and technical criteria for pouring approval.'
  },
  quickCasesLabel: {
    ar: 'حالات فحص هندسية نموذجية:',
    en: 'Standard Engineering Test Cases:'
  },

  // Project Info Card
  projectInfoTitle: {
    ar: 'بيانات المشروع وجهات الإشراف والاعتماد',
    en: 'Project Metadata & Supervising Entities'
  },
  projectInfoSubtitle: {
    ar: 'إدارة وتخصيص معلومات الموقع والمهندس المشرف قبل إصدار التقرير',
    en: 'Manage & customize site info and supervising engineer before report issuance'
  },
  uploadPhotoBtn: {
    ar: 'التقط أو ارفع صورة الموقع',
    en: 'Capture or Upload Site Photo'
  },
  removePhotoBtn: {
    ar: 'إزالة الصورة',
    en: 'Remove Photo'
  },
  cameraCaptureBtn: {
    ar: 'الكاميرا الميدانية',
    en: 'Site Camera'
  },
  stopCameraBtn: {
    ar: 'إيقاف الكاميرا',
    en: 'Stop Camera'
  },
  officialReportModalBtn: {
    ar: 'التقرير الرسمي المعتمد',
    en: 'Certified Official Report'
  },
  companyEntity: {
    ar: 'الشركة / الجهة',
    en: 'Company / Entity'
  },
  projectName: {
    ar: 'اسم المشروع',
    en: 'Project Name'
  },
  projectLocation: {
    ar: 'موقع المشروع',
    en: 'Project Location'
  },
  inspectorName: {
    ar: 'المهندس المراقب',
    en: 'Supervising Inspector'
  },
  contractorName: {
    ar: 'الشركة المنفذة',
    en: 'Executing Company'
  },
  consultantName: {
    ar: 'المرجع النظامي المعتمد',
    en: 'Governing Standard'
  },
  permitNumber: {
    ar: 'رقم رخصة البناء',
    en: 'Building Permit #'
  },

  // Vision Viewport & Tools
  visionViewportTitle: {
    ar: 'مساحة المعاينة البصرية الذكية',
    en: 'Smart Visual Inspection Viewport'
  },
  boxesLabel: {
    ar: 'صناديق الكشف',
    en: 'Bounding Boxes'
  },
  sbcClausesLabel: {
    ar: 'أرقام بنود SBC',
    en: 'SBC Clause Numbers'
  },
  resetZoom: {
    ar: 'إعادة الضبط',
    en: 'Reset'
  },
  codeCategorySelectLabel: {
    ar: 'تصنيف كود البناء للمطابقة',
    en: 'SBC Code Category for Compliance'
  },
  allCodesOption: {
    ar: 'كافة أكواد SBC ذات الصلة',
    en: 'All Applicable SBC Codes'
  },
  runAnalysisBtn: {
    ar: 'بدء الفحص والتحليل الهندسي الشامل',
    en: 'Run Comprehensive SBC Vision Inspection'
  },
  analyzingProgress: {
    ar: 'جاري فحص العناصر الإنشائية ومطابقة كود SBC...',
    en: 'Analyzing structural elements & verifying SBC compliance...'
  },
  detectedElementsTitle: {
    ar: 'العناصر الإنشائية المرصودة في الصورة',
    en: 'Detected Structural Elements in Photo'
  },
  tableElement: {
    ar: 'العنصر الإنشائي',
    en: 'Structural Element'
  },
  tableDimensions: {
    ar: 'الأبعاد المقدرة',
    en: 'Estimated Dimensions'
  },
  tableCondition: {
    ar: 'الحالة الإنشائية',
    en: 'Structural Condition'
  },

  // Scorecard & Findings
  complianceIndex: {
    ar: 'مؤشر الامتثال لـ SBC',
    en: 'SBC Compliance Index'
  },
  complianceRate: {
    ar: 'نسبة الامتثال',
    en: 'Compliance Rate'
  },
  // Accuracy Standards Mandatory Rules Keys
  accuracyStandardsTitle: {
    ar: 'معايير الدقة الهندسية الشاملة (٥ قواعد إلزامية)',
    en: 'Comprehensive Engineering Accuracy Standards (5 Mandatory Rules)'
  },
  measuredValueLabel: {
    ar: 'القياس المرصود',
    en: 'Measured Value'
  },
  limitValueLabel: {
    ar: 'الحد النظامي (SBC)',
    en: 'Standard Limit (SBC)'
  },
  varianceTextLabel: {
    ar: 'مقدار الانحراف / العجز',
    en: 'Variance / Discrepancy'
  },
  measurementSourceLabel: {
    ar: 'مصدر الرقم والقياس',
    en: 'Measurement Source'
  },
  clauseNumberLabel: {
    ar: 'رقم البند المرجعي',
    en: 'SBC Clause Number'
  },
  mandatoryStatusLabel: {
    ar: 'الصفة الإلزامية',
    en: 'Legal Nature'
  },
  mandatoryTrue: {
    ar: 'إلزامي نظاماً ',
    en: 'Mandatory '
  },
  mandatoryFalse: {
    ar: 'استرشادي / توصية ',
    en: 'Recommendation '
  },
  fullClauseTextLabel: {
    ar: 'النص الرسمي الكامل لبند الكود السعودي',
    en: 'Full Official SBC Clause Text'
  },
  tolerancesLabel: {
    ar: 'حدود التفاوت المسموحة',
    en: 'Permissible Tolerances'
  },
  complianceFormulaTitle: {
    ar: 'معادلة حساب نسبة الامتثال الوزنية',
    en: 'Weighted Compliance Calculation Formula'
  },
  complianceFormulaExplanation: {
    ar: 'الامتثال = ١٠٠٪ - [(العيوب الحرجة × ٤٠٪) + (العيوب المتوسطة × ٣٥٪) + (العيوب البسيطة × ٢٥٪)]',
    en: 'Compliance = 100% - [(Critical × 40%) + (Medium × 35%) + (Minor × 25%)]'
  },
  criticalCountLabel: {
    ar: 'عيوب حرجة (×٤٠٪)',
    en: 'Critical Defects (×40%)'
  },
  mediumCountLabel: {
    ar: 'ملاحظات متوسطة',
    en: 'Medium Findings'
  },
  minorCountLabel: {
    ar: 'ملاحظات بسيطة',
    en: 'Minor Observations'
  },
  findingsSectionTitle: {
    ar: 'سجل الملاحظات والعيوب المرصودة',
    en: 'Observed Findings & Defects Log'
  },
  auditWorkflowTitle: {
    ar: 'منهجية التدقيق ومطابقة المناطق (مُرشد ومُقترح راجع صحّح اعتمد)',
    en: 'Guided Audit & Region Matching (AI Suggests Review Correct Certify)'
  },
  viewModeBoxes: {
    ar: 'بطاقات الملاحظات',
    en: 'Detailed Cards'
  },
  viewModeTable: {
    ar: 'جدول التدقيق وفصل العناصر',
    en: 'Decoupled Audit Table'
  },
  auditStep1: {
    ar: '1. انظر للمربع المرقم على الصورة',
    en: '1. Check numbered box on photo'
  },
  auditStep2: {
    ar: '2. تحقق من مطابقة الوصف لما بداخل المربع حصراً',
    en: '2. Verify description matches box content only'
  },
  auditStep3: {
    ar: '3. عدّل أو احذف بنقرة واحدة إذا رُصد عيب بالخطأ',
    en: '3. Edit or delete with 1-click if falsely detected'
  },
  auditStep4: {
    ar: '4. اعتمد التقرير بعد المراجعة البصرية',
    en: '4. Certify report after visual verification'
  },
  boxRegionLabel: {
    ar: 'المربع / الموقع',
    en: 'Box / Location'
  },
  defectDescLabel: {
    ar: 'وصف العيب (داخل المربع فقط)',
    en: 'Defect (Inside Box Only)'
  },
  sbcClauseLabel: {
    ar: 'بند كود SBC',
    en: 'SBC Code Clause'
  },
  severityLabel: {
    ar: 'مستوى الخطورة',
    en: 'Severity'
  },
  requiredActionLabel: {
    ar: 'الإجراء المطلوب',
    en: 'Required Action'
  },
  actionsLabel: {
    ar: 'إجراءات',
    en: 'Actions'
  },
  inspectorNotesTitle: {
    ar: 'ملاحظات وتوجيهات المهندس المفتش الميدانية',
    en: 'Field Inspector Notes & Site Observations'
  },
  inspectorNotesPlaceholder: {
    ar: 'اكتب ملاحظاتك الميدانية هنا (مثال: رصد تعشيش بالقاعدة الشرقية، عدم كفاية الغطاء الخرساني، تباعد الكانات غير مطابق...)، وستُقرأ وتُدرج بالكامل في التحليل والتقرير المعتمد...',
    en: 'Write your site notes here (e.g., concrete honeycombing observed, rebar cover insufficient, stirrup spacing non-compliant...), and they will be fully analyzed and included in the certified report...'
  },
  inspectorNotesHint: {
    ar: 'الملاحظات تُقرأ وتُحلل بواسطة الذكاء الاصطناعي وتُدرج تلقائياً في التقرير الرسمي المعتمد دون أي نقص.',
    en: 'Notes are parsed by AI and automatically included in full in the certified official report.'
  },
  addNewFindingBtn: {
    ar: 'إضافة ملاحظة / عيب جديد',
    en: 'Add New Finding / Defect'
  },
  editFindingBtn: {
    ar: 'تعديل الملاحظة',
    en: 'Edit Finding'
  },
  deleteFindingBtn: {
    ar: 'حذف الملاحظة',
    en: 'Delete Finding'
  },
  saveFindingBtn: {
    ar: 'حفظ الملاحظة',
    en: 'Save Finding'
  },
  cancelBtn: {
    ar: 'إلغاء',
    en: 'Cancel'
  },
  findingTitleLabel: {
    ar: 'عنوان الملاحظة / العيب:',
    en: 'Finding / Defect Title:'
  },
  findingSeverityLabel: {
    ar: 'درجة الخطورة والأهمية:',
    en: 'Severity Level:'
  },
  findingSbcRefLabel: {
    ar: 'البند المرجعي في الكود السعودي (SBC):',
    en: 'SBC Code Reference Clause:'
  },
  findingSbcTitleLabel: {
    ar: 'اسم كود البناء المرجعي:',
    en: 'SBC Code Title:'
  },
  findingEvidenceLabel: {
    ar: 'الدليل البصري والمشاهدة الحقلية:',
    en: 'Visual Evidence / Site Observation:'
  },
  findingRiskLabel: {
    ar: 'المخاطر والتفسير الفني الهندسي:',
    en: 'Structural Risk & Technical Justification:'
  },
  findingRectMethodLabel: {
    ar: 'طريقة المعالجة والإصلاح المعتمدة:',
    en: 'Approved Rectification Method:'
  },
  findingRectMaterialsLabel: {
    ar: 'المواد المطلوبة (مفصولة بفواصل):',
    en: 'Required Materials (comma separated):'
  },
  findingRectStepsLabel: {
    ar: 'خطوات التنفيذ الميدانية (سطر لكل خطوة):',
    en: 'Site Action Steps (one per line):'
  },
  quickPresetsLabel: {
    ar: 'إدراج ملاحظات شائعة سريعة:',
    en: 'Insert Quick Common Observations:'
  },
  includeInspectorNotesInReport: {
    ar: 'ملاحظات المهندس الميدانية',
    en: 'Inspector Notes'
  },
  clickToFocusNote: {
    ar: 'انقر على أي ملاحظة لعرض التفاصيل وتكبير العنصر',
    en: 'Click any finding to inspect details & zoom'
  },
  officialDecisionTitle: {
    ar: 'القرار الهندسي الرسمي',
    en: 'Official Engineering Decision'
  },
  decisionApproved: {
    ar: 'معتمد ومطابق للاشتراطات',
    en: 'Approved & Compliant'
  },
  decisionConditional: {
    ar: 'موافقة مشروطة بمعالجة العيوب',
    en: 'Conditional Approval (Rectification Required)'
  },
  decisionRejected: {
    ar: 'مرفوض - إيقاف الأعمال فوراً',
    en: 'Rejected - Stop Work Immediately'
  },
  supervisingDirectivesTitle: {
    ar: 'توجيهات مهندس الإشراف والاعتماد النهائي',
    en: 'Supervising Engineer Directives & Final Handover'
  },
  prerequisitesApproval: {
    ar: 'حالة إذن الصب / الاستلام:',
    en: 'Pouring / Handover Permission:'
  },
  approvedToProceed: {
    ar: 'مسموح باستكمال العمل',
    en: 'Approved to Proceed'
  },
  haltedPendingRectification: {
    ar: 'موقوف لحين الإصلاح وإعادة المعاينة',
    en: 'Halted pending rectification'
  },
  awaitingVisualInspectionTitle: {
    ar: 'بانتظار إجراء الفحص البصري',
    en: 'Awaiting Visual Inspection'
  },
  awaitingVisualInspectionDesc: {
    ar: 'اضغط على زر "بدء الفحص والتحليل الهندسي" للبدء في معالجة عناصر الموقع واستخراج تقييم الامتثال.',
    en: 'Click "Run Comprehensive SBC Vision Inspection" to analyze site elements and calculate compliance scores.'
  },

  // Severity Terms
  severityCritical: {
    ar: 'حرج',
    en: 'Critical'
  },
  severityMedium: {
    ar: 'متوسط',
    en: 'Medium'
  },
  severityMinor: {
    ar: 'بسيط',
    en: 'Minor'
  },
  severityCompliant: {
    ar: 'مطابق',
    en: 'Compliant'
  },

  // Technical Breakdown
  visualEvidenceTitle: {
    ar: 'الدليل البصري:',
    en: 'Visual Evidence:'
  },
  technicalJustificationTitle: {
    ar: 'المخاطر الإنشائية والتفسير الفني:',
    en: 'Structural Risk & Technical Justification:'
  },
  approvedRectificationTitle: {
    ar: 'طريقة الإصلاح والمعالجة المعتمدة:',
    en: 'Approved Rectification Method:'
  },
  materialsRequiredTitle: {
    ar: 'المواد المطلوبة:',
    en: 'Materials Required:'
  },
  actionStepsTitle: {
    ar: 'خطوات التنفيذ الميدانية:',
    en: 'Site Execution Steps:'
  },

  // SBC Explorer
  sbcDigitalLibrary: {
    ar: 'المكتبة الرقمية للجنة الوطنية لكود البناء السعودي',
    en: 'Digital Knowledge Base of the Saudi Building Code National Committee'
  },
  sbcKnowledgeBaseTitle: {
    ar: 'مستكشف الكود السعودي للبناء (SBC)',
    en: 'Saudi Building Code (SBC Knowledge Base)'
  },
  sbcKnowledgeBaseDesc: {
    ar: 'تصفح الأبواب والبنود النظامية والتفاوتات الهندسية المسموحة، مع محرك استشاري ذكي للإجابة عن اشتراطات القبول والاستلام الموقعي.',
    en: 'Browse clauses, tolerances, and engineering specifications with an AI assistant for compliance verification.'
  },
  searchClausesPlaceholder: {
    ar: 'بحث في بنود الكود والتفاوتات (مثل SBC 304 أو الغطاء الخرساني)...',
    en: 'Search clauses & tolerances (e.g. SBC 304, concrete cover)...'
  },
  aiAssistantConsultantTitle: {
    ar: 'المساعد الاستشاري الفوري للكود السعودي:',
    en: 'Instant Saudi Building Code AI Consultant:'
  },
  aiAssistantExamplePlaceholder: {
    ar: 'مثال: ما هو الحد الأدنى لسمك الغطاء الخرساني للقواعد المصبوبة على التربة وفق SBC 304؟',
    en: 'Example: What is the minimum concrete cover for footings cast against earth per SBC 304?'
  },
  consultBtn: {
    ar: 'استشارة فورية',
    en: 'Instant Consult'
  },
  consultingProgress: {
    ar: 'جاري الاستعلام...',
    en: 'Querying Code...'
  },
  referenceLegalFatwaTitle: {
    ar: 'الفتوى الهندسية المرجعية للكود السعودي:',
    en: 'Official SBC Engineering Reference:'
  },
  primaryClausesTitle: {
    ar: 'البنود والاشتراطات الهندسية المعتمدة',
    en: 'Primary Engineering Clauses & Tolerances'
  },
  requirementLabel: {
    ar: 'نص الاشتراط النظامي:',
    en: 'Mandatory Requirement:'
  },
  toleranceLabel: {
    ar: 'التفاوت المسموح:',
    en: 'Allowable Tolerance:'
  },
  commonDefectsLabel: {
    ar: 'أبرز المخالفات والعيوب الشائعة:',
    en: 'Common Defects & Non-Compliances:'
  },

  // System Blueprint
  blueprintSpecsDocument: {
    ar: 'وثيقة المواصفات الفنية والتصميم المفهومي الشامل للمنظومة',
    en: 'Comprehensive Technical Specifications & Conceptual Architecture Blueprint'
  },
  blueprintMainTitle: {
    ar: 'المعمارية الهندسية لمنظومة الذكاء الاصطناعي لفحص كود البناء السعودي (SBC)',
    en: 'System Architecture Blueprint for AI Saudi Building Code Inspector (SBC)'
  },
  blueprintMainDesc: {
    ar: 'تصميم مفهومي متكامل لنظام ذكاء اصطناعي يدمج تقنيات الرؤية الحاسوبية المتقدمة مع قاعدة المعرفة الهندسية للكود السعودي للبناء، بهدف أتمتة وضبط الجودة الإنشائية والمعمارية في مشاريع المملكة.',
    en: 'An end-to-end AI architecture merging computer vision with the Saudi Building Code knowledge base to automate structural and architectural quality assurance across the Kingdom.'
  },
  blueprintVersionLabel: {
    ar: 'الإصدار: SBC-AI-ARCH-v2.6',
    en: 'Version: SBC-AI-ARCH-v2.6'
  },
  blueprintComplianceLabel: {
    ar: 'المطابقة: اللجنة الوطنية لكود البناء السعودي (SBC)',
    en: 'Compliance: Saudi Building Code National Committee (SBC)'
  },
  printExportDocBtn: {
    ar: 'طباعة وتصدير الوثيقة',
    en: 'Print / Export Blueprint'
  },
  sevenPillarsTitle: {
    ar: 'المحاور السبعة للتصميم المفهومي:',
    en: 'The Seven Conceptual Pillars:'
  },
  integrationReadinessTitle: {
    ar: 'جاهزية التكامل الحكومي والتطبيقي:',
    en: 'Governmental & Ecosystem Integration:'
  },
  integrationReadinessDesc: {
    ar: 'تمت هندسة هذا المفهوم ليتوافق مع واجهات برمجة التطبيقات (APIs) لمنصة بلدي، ونظام اعتماد المكاتب الاستشارية لدى الهيئة السعودية للمهندسين، ومتطلبات الدفاع المدني والتأمين الإلزامي.',
    en: 'Engineered for seamless API interoperability with Balady Platform, Saudi Council of Engineers consultant licensing, Civil Defense regulations, and Inherent Defects Insurance.'
  },
  pillarNumberLabel: {
    ar: 'المحور رقم',
    en: 'Pillar #'
  },
  dataflowPipelineTitle: {
    ar: 'مخطط تدفق العمليات والمعمارية المفهومية:',
    en: 'Conceptual Architecture & Dataflow Pipeline:'
  },

  // Official Report Modal
  reportModalTitle: {
    ar: 'معاينة التقرير الهندسي الرسمي المعتمد',
    en: 'Site Inspection Report Preview'
  },
  reportModalBadge: {
    ar: 'مراقب الموقع الهندسي - ENGINEERING SITE MONITOR',
    en: 'ENGINEERING SITE MONITOR'
  },
  icadCompanyNameAr: {
    ar: 'مراقب الموقع الهندسي - مهندس مدني / أحمد هليل الذبياني',
    en: 'Engineering Site Monitor - Civil Eng. Ahmed Hulaiel Al-Dubyane'
  },
  icadCompanyNameEn: {
    ar: 'ENGINEERING SITE MONITOR - Eng. Ahmed Hulaiel Al-Dubyane',
    en: 'ENGINEERING SITE MONITOR - Eng. Ahmed Hulaiel Al-Dubyane'
  },
  customizeContent: {
    ar: 'تخصيص المحتوى',
    en: 'Customize Content'
  },
  shareAndSend: {
    ar: 'إرسال ومشاركة',
    en: 'Share & Dispatch'
  },
  saveLocal: {
    ar: 'حفظ محلياً',
    en: 'Save Locally'
  },
  exportImageBtn: {
    ar: 'تحميل / طباعة التقرير بصورة',
    en: 'Download / Print Report as Image'
  },
  downloadFullReportImageBtn: {
    ar: 'تحميل / طباعة التقرير بصورة (HD)',
    en: 'Download / Print Report as Single Image (HD)'
  },
  downloadFullReportImageDesc: {
    ar: 'تصدير التقرير كاملاً مع الجدول والبيانات والصورة في صورة واحدة واضحة عالية الجودة للمشاركة والحفظ',
    en: 'Export complete report with table, data, and photo in a single high-definition image'
  },
  exportAllPagesBtn: {
    ar: 'تصدير صفحات A4 منفصلة',
    en: 'Export A4 Pages'
  },
  exportPage1Btn: {
    ar: 'تصدير الصفحة 1',
    en: 'Export Page 1'
  },
  exportPage2Btn: {
    ar: 'تصدير الصفحة 2',
    en: 'Export Page 2'
  },
  page1Badge: {
    ar: 'صفحة 1 من 2 (الملخص والمعاينة)',
    en: 'Page 1 of 2 (Summary & Photo)'
  },
  page2Badge: {
    ar: 'صفحة 2 من 2 (جدول العيوب والتواقيع)',
    en: 'Page 2 of 2 (Findings & Signatures)'
  },
  pageContinuation: {
    ar: 'تابع تقرير تفتيش ومطابقة كود البناء السعودي (SBC)',
    en: 'Saudi Building Code (SBC) Compliance Report - Continuation'
  },
  exportImageGenerating: {
    ar: 'جاري تصدير صفحات التقرير بدقة A4 القياسية...',
    en: 'Exporting report pages in standard A4 resolution...'
  },
  printPdfBtn: {
    ar: 'طباعة / حفظ كـ PDF',
    en: 'Print / Save PDF'
  },
  closeBtn: {
    ar: 'إغلاق',
    en: 'Close'
  },
  saudiArabia: {
    ar: 'المملكة العربية السعودية',
    en: 'Kingdom of Saudi Arabia'
  },
  ministry: {
    ar: 'مطار الأمير محمد بن عبدالعزيز الدولي',
    en: 'Prince Mohammad Bin Abdulaziz International Airport'
  },
  platformTitle: {
    ar: 'مراقب الموقع الهندسي - ENGINEERING SITE MONITOR',
    en: 'ENGINEERING SITE MONITOR'
  },
  sbcBadgeLabel: {
    ar: 'كود البناء السعودي',
    en: 'Saudi Building Code (SBC)'
  },
  docTitle: {
    ar: 'تقرير تفتيش ومطابقة إنشائية',
    en: 'Site Inspection Report'
  },
  docNumberLabel: {
    ar: 'رقم الوثيقة:',
    en: 'Document ID:'
  },
  dateLabel: {
    ar: 'التاريخ:',
    en: 'Date:'
  },
  aiCertifiedBadge: {
    ar: 'معتمد بالذكاء الاصطناعي',
    en: 'AI Vision Certified'
  },
  inspectorNameCard: {
    ar: 'المهندس المراقب',
    en: 'Supervising Inspector'
  },
  companyNameCard: {
    ar: 'الشركة المنفذة',
    en: 'Executing Company'
  },
  consultantNameCard: {
    ar: 'المرجع النظامي المعتمد',
    en: 'Governing Standard'
  },
  airportNameCard: {
    ar: 'اسم المطار',
    en: 'Airport Name'
  },
  cityNameCard: {
    ar: 'المدينة',
    en: 'City'
  },
  severityFilterLabel: {
    ar: 'تصفية البنود:',
    en: 'Items Filter:'
  },
  allFindingsFilter: {
    ar: 'كافة الملاحظات',
    en: 'All Observations'
  },
  criticalOnlyFilter: {
    ar: 'العيوب الحرجة فقط',
    en: 'Critical Defects Only'
  },
  criticalAndMediumFilter: {
    ar: 'العيوب الحرجة والمتوسطة',
    en: 'Critical & Medium Defects'
  },
  execSummaryTitle: {
    ar: 'الملخص التنفيذي للمعاينة الفنية ومطابقة SBC:',
    en: 'Executive Summary & SBC Compliance Evaluation:'
  },
  annotatedPhotoTitle: {
    ar: 'الصورة الهندسية الميدانية المعززة بإحداثيات الرؤية الحاسوبية:',
    en: 'Site Photo Evidence with Computer Vision Bounding Coordinates:'
  },
  annotatedEvidenceBadge: {
    ar: 'أدلة مرئية موثقة',
    en: 'Annotated Visual Evidence'
  },
  findingsTableTitle: {
    ar: 'جدول العيوب والمخالفات وبنود كود SBC وخطة المعالجة الإلزامية:',
    en: 'Critical Defects, SBC Code Clauses & Corrective Action Plan:'
  },
  sbcCodeReferenceLabel: {
    ar: 'البند النظامي المخالف:',
    en: 'SBC Code Reference:'
  },
  contractorSign: {
    ar: 'الشركة المنفذة (المقاول):',
    en: 'Executing Company (Contractor):'
  },
  consultantSign: {
    ar: 'اعتماد كود البناء السعودي SBC:',
    en: 'SBC Code Endorsement:'
  },
  baladyVerification: {
    ar: 'التحقق عبر منصة بلدي',
    en: 'Verification via Balady Platform'
  },
  signaturePlaceholder: {
    ar: 'التوقيع والختم المعتمد',
    en: 'Authorized Signature & Stamp'
  },
  copyShareText: {
    ar: 'نسخ ملخص التقرير',
    en: 'Copy Report Summary'
  },
  copiedSuccess: {
    ar: 'تم النسخ للحافظة!',
    en: 'Copied to Clipboard!'
  },
  nativeShare: {
    ar: 'مشاركة سريعة',
    en: 'Quick Share'
  },

  // 9 New Official Readiness Requirements Keys
  elementClassificationLabel: {
    ar: 'تصنيف العنصر الإنشائي المراد فحصه:',
    en: 'Target Structural Element Type:'
  },
  elementColumns: {
    ar: 'أعمدة خرسانية مسلحة (Columns)',
    en: 'Reinforced Concrete Columns'
  },
  elementFootings: {
    ar: 'قواعد وأساسات ولبشة (Footings & Rafts)',
    en: 'Footings, Foundations & Rafts'
  },
  elementBeams: {
    ar: 'كمرات وجسور ساقطة/مدفونة (Beams)',
    en: 'Concrete Beams (Drop/Hidden)'
  },
  elementSlabs: {
    ar: 'أسقف وبلاطات مصمتة/هوردي/فلات (Slabs)',
    en: 'Slabs (Solid, Hollow-Core, Flat)'
  },
  elementShearWalls: {
    ar: 'جدران قص وأقبية (Shear & Retaining Walls)',
    en: 'Shear Walls & Basement Retaining Walls'
  },
  elementTieBeams: {
    ar: 'ميدات ورقاب أعمدة (Tie Beams & Neck Columns)',
    en: 'Ground Tie Beams & Column Necks'
  },
  elementWaterTanks: {
    ar: 'خزانات مياه أرضية وعلوية (Water Tanks)',
    en: 'Underground & Overhead Water Tanks'
  },
  elementStairs: {
    ar: 'أدراج وسلالم خرسانية (Concrete Stairs)',
    en: 'Concrete Stairs'
  },
  elementExcavation: {
    ar: 'حفريات وسند جوانب الحفر (Excavation & Shoring)',
    en: 'Excavations & Shoring Systems'
  },
  elementMep: {
    ar: 'تمديدات ومواسير وجلب MEP (MEP Sleeves & Conduits)',
    en: 'Embedded MEP Sleeves & Conduits'
  },
  elementFinishing: {
    ar: 'عزل مائي وحراري وتشطيبات (Insulation & Masonry)',
    en: 'Waterproofing, Insulation & Masonry'
  },
  elementGeneral: {
    ar: 'فحص إنشائي عام (General Structural)',
    en: 'General Structural Inspection'
  },

  measurementToolBtn: {
    ar: 'أداة القياس والمعايرة ',
    en: 'Measurement Tool '
  },
  blueprintCompareBtn: {
    ar: 'المقارنة مع المخطط ',
    en: 'Blueprint Comparison '
  },
  digitalSignaturesBtn: {
    ar: 'الاعتماد والتوقيع الثلاثي ',
    en: 'Triple Signatures '
  },
  favoritesBtn: {
    ar: 'المفضلة ',
    en: 'Favorites '
  },
  historyBtn: {
    ar: 'سجل الفحوصات ',
    en: 'Inspection History '
  },
  exportPdfBtn: {
    ar: 'تصدير تقرير PDF ',
    en: 'Export PDF Report '
  },
  exportAnnotatedImageBtn: {
    ar: 'تصدير صورة الفحص ',
    en: 'Export Annotated Image '
  },
  copyFindingText: {
    ar: 'نسخ الملاحظة',
    en: 'Copy Finding'
  },
  addToFavorites: {
    ar: 'أضف للمفضلة',
    en: 'Add to Favorites'
  },
  savedToFavorites: {
    ar: 'محفوظ ',
    en: 'Favorited '
  },
  elementRoadsPavements: {
    ar: 'الأرصفة وطبقات الطرق (SBC 401 & الأمانات)',
    en: 'Roads, Pavements & Kerbstones (SBC 401)'
  },
  roadsPavementsDesc: {
    ar: 'فحص طبقات الرصف الإسفلتية، استواء السطح بالقدة، البلدورات، الظهر الساند Haunching، فواصل التمدد، وميول تصريف السيول',
    en: 'Inspection of asphalt layers, straightedge smoothness, kerbstones, concrete haunching, expansion joints & drainage slopes'
  },
  roadsSbc401Badge: {
    ar: 'كود الطرق والأرصفة SBC 401',
    en: 'SBC 401 Road & Pavements'
  },

  // Additional UI & Report Engineering Keys
  mandatoryClauseLabel: {
    ar: 'بند إلزامي نظاماً',
    en: 'Mandatory SBC Clause'
  },
  recommendationClauseLabel: {
    ar: 'توصية فنية استرشادية',
    en: 'Engineering Recommendation'
  },
  elementEarthworks: {
    ar: 'أعمال التربة والردم والحفر (Earthworks & Excavation)',
    en: 'Earthworks, Excavation & Backfilling'
  },
  elementMEP: {
    ar: 'التمديدات الكهروميكانيكية (MEP Installations)',
    en: 'MEP Installations & Embedded Sleeves'
  },
  elementFinishes: {
    ar: 'التشطيبات واللياسة والعزل (Finishes & Waterproofing)',
    en: 'Finishes, Plastering & Waterproofing'
  },
  measurementTool: {
    ar: 'أداة القياس والمعايرة',
    en: 'Measurement Tool'
  },
  favorites: {
    ar: 'المفضلة',
    en: 'Favorites'
  },
  digitalSignatures: {
    ar: 'التوقيع الرقمي والاعتماد',
    en: 'Digital Signatures'
  },
  historyLog: {
    ar: 'سجل الفحوصات',
    en: 'Inspection Log'
  },
  copyFinding: {
    ar: 'نسخ الملاحظة',
    en: 'Copy Finding'
  },
  saveToFavorites: {
    ar: 'حفظ في المفضلة',
    en: 'Save to Favorites'
  },
  varianceLabel: {
    ar: 'مقدار الانحراف / التفاوت',
    en: 'Measured Variance'
  },

  // Footer
  footerDesc: {
    ar: 'مراقب الموقع الهندسي — مرجع العمل: كود البناء السعودي SBC',
    en: 'Engineering Site Monitor — Saudi Building Code SBC'
  },
  footerSub: {
    ar: 'المهندس المراقب: م. أحمد هليل الذبياني | كود البناء السعودي SBC',
    en: 'Supervising Inspector: Eng. Ahmed Hulaiel Al-Dubyane | Saudi Building Code SBC'
  },
  nationalCommittee: {
    ar: 'اللجنة الوطنية لكود البناء السعودي',
    en: 'Saudi Building Code National Committee'
  },
  baladyPlatform: {
    ar: 'منصة بلدي',
    en: 'Balady Platform'
  },
  saudiCouncilEngineers: {
    ar: 'الهيئة السعودية للمهندسين',
    en: 'Saudi Council of Engineers'
  },

  // Platform Dashboard, Checklists, 5-Stage NCRs & Daily Reports
  dashTitle: {
    ar: 'لوحة القيادة والمتابعة الهندسية الميدانية',
    en: 'Field Engineering Operations Dashboard'
  },
  dashSubtitle: {
    ar: 'مراقبة مؤشرات الامتثال لكود البناء السعودي، الملاحظات الحرجة، وتقارير المواقع اليومية',
    en: 'Live tracking of SBC compliance metrics, critical NCRs, and daily site execution reports'
  },
  kpiProjects: {
    ar: 'المشاريع النشطة',
    en: 'Active Projects'
  },
  kpiInspections: {
    ar: 'الفحوصات الميدانية',
    en: 'Field Inspections'
  },
  kpiOpenNcrs: {
    ar: 'ملاحظات وNCR مفتوحة',
    en: 'Open Obs / NCRs'
  },
  kpiCriticalOverdue: {
    ar: 'حرجة / متأخرة',
    en: 'Critical / Overdue'
  },
  kpiClosureRate: {
    ar: 'نسبة الإغلاق',
    en: 'Closure Rate'
  },
  kpiAvgCompliance: {
    ar: 'متوسط الامتثال SBC',
    en: 'Avg SBC Compliance'
  },
  dailyReportsBtn: {
    ar: 'التقارير اليومية',
    en: 'Daily Reports'
  },
  resetDemoBtn: {
    ar: 'إعادة تعيين البيانات التجريبية',
    en: 'Reset Demo Data'
  },
  demoFallbackBadge: {
    ar: 'تحليل تجريبي (مرجع SBC)',
    en: 'Demo Analysis (SBC Rule-Based)'
  },
  convertToNcr: {
    ar: 'تحويل لملاحظة / NCR',
    en: 'Convert to Obs / NCR'
  },
  linkToNcr: {
    ar: 'ربط بملاحظة / NCR',
    en: 'Link to Obs / NCR'
  },
  ncrStagePending: {
    ar: 'مفتوحة',
    en: 'Open'
  },
  ncrStageInProgress: {
    ar: 'قيد المعالجة',
    en: 'In Progress'
  },
  ncrStageRectified: {
    ar: 'تمت المعالجة',
    en: 'Rectified'
  },
  ncrStageVerified: {
    ar: 'تم التحقق',
    en: 'Verified'
  },
  ncrStageClosed: {
    ar: 'مغلقة',
    en: 'Closed'
  },
};

interface I18nContextValue {
  language: Language;
  dir: 'rtl' | 'ltr';
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('sbc_app_language');
      if (saved === 'ar' || saved === 'en') {
        return saved;
      }
    } catch {
      // fallback
    }
    return 'ar';
  });

  const dir: 'rtl' | 'ltr' = language === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    try {
      localStorage.setItem('sbc_app_language', language);
    } catch {
      // storage unavailable
    }
    document.documentElement.setAttribute('dir', dir);
    document.documentElement.setAttribute('lang', language);
  }, [language, dir]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
  };

  const toggleLanguage = () => {
    setLanguageState((prev) => (prev === 'ar' ? 'en' : 'ar'));
  };

  const t = (key: string): string => {
    if (translations[key]) {
      return translations[key][language] || translations[key].ar || key;
    }
    return key;
  };

  return (
    <I18nContext.Provider value={{ language, dir, setLanguage, toggleLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
};

export const useI18n = (): I18nContextValue => {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
};
