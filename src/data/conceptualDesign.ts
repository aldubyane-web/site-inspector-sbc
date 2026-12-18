export interface ConceptSection {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  icon: string;
  summary: string;
  subsections: {
    title: string;
    description: string;
    details: string[];
    technicalBadges?: string[];
    codeSnippetsOrSchema?: string;
  }[];
  architecturalDiagram?: {
    nodes: { id: string; label: string; role: string; type: 'input' | 'process' | 'database' | 'output' | 'ai' }[];
    connections: { from: string; to: string; label?: string }[];
  };
}

// Conceptual Blueprint for Saudi Building Code AI Engine

export const CONCEPTUAL_BLUEPRINT_EN: ConceptSection[] = [
  {
    id: 'objective',
    number: '01',
    title: 'Core System Objective & Strategic Value',
    subtitle: 'Digitization and Automation of Engineering Inspection under Saudi Building Code (SBC)',
    icon: 'Target',
    summary: 'Establishing a sovereign AI computer-vision infrastructure for instant site verification, accelerating structural compliance for Saudi Vision 2030 projects and Balady platform.',
    subsections: [
      {
        title: 'Core Value for the Saudi Construction Sector',
        description: 'Transforming legacy subjective visual inspections into an ultra-precise AI-driven pipeline that provides real-time verification mapped directly to statutory SBC clauses.',
        details: [
          'Reduces on-site inspection time from hours to seconds per structural element.',
          'Seamless interoperability with Balady platform and National Committee for Saudi Building Code.',
          'Protects lives and investments by early detection of structural, rebar, and thermal defects before concrete casting.',
          'Empowers site inspectors and graduate engineers with instant clause references and approved remediation method statements.',
        ],
        technicalBadges: ['Saudi Vision 2030', 'Balady Platform', 'SBC National Committee', 'Instant Occupancy Permit'],
      },
      {
        title: 'Target User Personas & Practical Use Cases',
        description: 'Engineered to serve diverse stakeholders in the Saudi built environment with tailored role-based workflows.',
        details: [
          'Engineering Consulting Offices (Supervision, Quality Control & QA/QC Engineers).',
          'Municipal & Balady Inspectors (Building Completion and Occupancy Certification Committees).',
          'General Contracting & Real Estate Developers (Continuous self-inspection prior to RFI submissions).',
          'Inherent Defects Insurance (IDI) Companies for quantitative technical risk scoring.',
          'Property Owners and Private Villa Developers to verify residential structural integrity.',
        ],
        technicalBadges: ['Consulting Firms', 'Municipalities', 'IDI Insurers', 'General Contractors'],
      },
    ],
    architecturalDiagram: {
      nodes: [
        { id: 'site_photo', label: 'Field Site Capture (Site Image)', role: 'Inspector Smartphone / Drone Feed', type: 'input' },
        { id: 'cv_engine', label: 'Multi-Task CV Engine', role: 'Feature Extraction & Entity Bounding', type: 'ai' },
        { id: 'sbc_rag', label: 'SBC Semantic Knowledge RAG', role: 'Vector DB of All SBC Codes', type: 'database' },
        { id: 'compliance_eval', label: 'Compliance Evaluator', role: 'Tolerance Matching & Scoring', type: 'process' },
        { id: 'official_report', label: 'Certified Inspection Report', role: 'QR Code + Clause Citations + Remediation', type: 'output' },
      ],
      connections: [
        { from: 'site_photo', to: 'cv_engine', label: 'Send Image' },
        { from: 'cv_engine', to: 'compliance_eval', label: 'Detected Elements' },
        { from: 'sbc_rag', to: 'compliance_eval', label: 'SBC Clauses' },
        { from: 'compliance_eval', to: 'official_report', label: 'Generate Decision' },
      ],
    },
  },
  {
    id: 'computer_vision',
    number: '02',
    title: 'Computer Vision Architecture & Geometry',
    subtitle: 'Photogrammetry, Semantic Segmentation, Metric Vision, and Anomaly Detection',
    icon: 'Eye',
    summary: 'A hybrid vision pipeline combining Vision Transformers (ViT), YOLO models, and photogrammetric calibration algorithms for sub-millimeter on-site measurement.',
    subsections: [
      {
        title: '1. Image Input & Field Data Ingestion Pipeline',
        description: 'Multi-channel ingestion with automatic preprocessing to handle harsh lighting, dust, and dynamic site conditions.',
        details: [
          'Direct mobile/tablet camera capture with Gyroscope and LiDAR depth feeds.',
          'High-resolution upload supporting Drone and 360-degree spherical camera datasets.',
          'Supported Formats: JPEG, PNG, HEIC, TIFF, WebP, Point Clouds (LAS), and DWG/PDF drawing overlays.',
          'Adaptive Preprocessing: Real-time HDR exposure correction, dust dehazing, and adaptive histogram equalization.',
        ],
        technicalBadges: ['LiDAR Integration', 'Gyroscope Orientation', 'HDR Enhancement', 'Drone Feed'],
      },
      {
        title: '2. Structural Entity Classification & Rebar Segmentation',
        description: 'Precise instance segmentation across reinforced concrete, masonry, fire barriers, and MEP networks.',
        details: [
          'Concrete Elements: Isolated/combined footings, tie beams, rectangular/circular columns, beams, flat slabs, shear walls.',
          'Rebar Analytics: Bar diameter estimation, tie spacing, 135° hook verification, lap splice lengths, and spacer block distribution.',
          'Masonry & Envelopes: Concrete/AAC blocks, lintels, expansion joints, plaster wire mesh, and XPS/PU insulation layers.',
          'MEP & Fire Safety: HVAC ducts, emergency egress clearances, smoke detectors, fire sprinklers, and rated firestop penetrations.',
        ],
        technicalBadges: ['Semantic Segmentation', 'Instance Segmentation', 'YOLO-v11 / Mask-RCNN', 'SAM Model'],
      },
      {
        title: '3. Metric Vision & Real-World Dimension Estimation',
        description: 'Extracting metric measurements from 2D photos using advanced photogrammetric and optical reference algorithms.',
        details: [
          'Reference Marker Recognition: Measuring tape detection, standard SBC calibration card (10x10 cm), or standard 20x20x40 cm block geometry.',
          'ToF & Depth Sensors: Focal length calibration and 3D point cloud projection for ±2 mm true spatial spacing measurement.',
          'Plumbness & Level Analysis: Hough transform and vanishing point calculations to detect vertical tilts and column deviations.',
        ],
        technicalBadges: ['Photogrammetry', 'ToF Depth Estimation', 'Vanishing Point Analysis', 'Hough Transform'],
      },
      {
        title: '4. Anomaly & Defect Detection',
        description: 'Comprehensive identification of non-conformances against project drawings and SBC statutory requirements.',
        details: [
          'Honeycombing & Segregation: Area, depth, and exposed rebar percentage analysis.',
          'Crack Morphometry: Pixel-to-mm width measurement and pattern classification (shear 45°, flexural, shrinkage, settlement).',
          'Corrosion & Spalling: Surface rust staining, concrete spalling, and rebar cross-section loss calculation.',
          'Thermal Bridging & Moisture: Discontinuous thermal insulation and efflorescence detection.',
        ],
        technicalBadges: ['Crack Morphometry', 'Corrosion Classifier', 'Defect Bounding Boxes', 'Multi-Scale Feature Pyramid'],
      },
    ],
  },
  {
    id: 'sbc_knowledge_base',
    number: '03',
    title: 'Saudi Building Code (SBC) Knowledge Base & RAG',
    subtitle: 'Engineering Ontology, Dense Semantic Retrieval, and Instant Clause Mapping',
    icon: 'BookOpen',
    summary: 'A structured engineering vector knowledge base encompassing the complete Saudi Building Code library with real-time semantic linking.',
    subsections: [
      {
        title: 'Comprehensive Coverage of Saudi Building Codes',
        description: 'Complete integration across all official SBC volumes and technical bulletins.',
        details: [
          'SBC 201: General Architectural Code (Setbacks, Clearances, Natural Light, Accessibility).',
          'SBC 301 - SBC 306: Structural Codes (SBC 304 Concrete, SBC 305 Masonry, SBC 303 Soils & Foundations, SBC 306 Steel).',
          'SBC 801: Fire Protection, Life Safety, and Emergency Egress Code.',
          'SBC 601 / SBC 602: Energy Conservation & Thermal Insulation U-Value Criteria.',
          'SBC 401 & SBC 501: Electrical & Mechanical Codes, HVAC Ventilation Standards.',
          'SBC 701 & SBC 702: Sanitary, Plumbing, and Water Supply Code.',
          'SBC 1101 & SBC 1102: Saudi Residential Building Code for Villas and Homes.',
        ],
        technicalBadges: ['SBC 201-1102', 'SASO Standards', 'Saudi Civil Defense', 'MoMAH Guidelines'],
      },
      {
        title: 'Continuous Synchronization Pipeline',
        description: 'Architecture guaranteeing continuous synchronization with circulars and amendments from the National Committee.',
        details: [
          'Conversion of code clauses, tables, and standard details into high-dimensional vector embeddings and graph ontologies.',
          'Automated ingestion of amendments from the National SBC Committee and Ministry of Municipalities and Housing.',
          'Hybrid Dense + Sparse Semantic Search matching observed defect descriptions to precise legal clauses in milliseconds.',
        ],
        technicalBadges: ['Vector Database', 'Knowledge Graphs', 'Hybrid Search', 'Continuous Ingestion Pipeline'],
      },
    ],
  },
  {
    id: 'analysis_mechanism',
    number: '04',
    title: 'Analysis Engine & Decision Generation',
    subtitle: 'Defect Pinpointing, Severity Matrix, Engineering Rationale, and Remediation Statements',
    icon: 'Cpu',
    summary: 'A multi-tier reasoning engine translating visual detections into actionable engineering decisions, evidence logs, and field remediation statements.',
    subsections: [
      {
        title: '1. Defect Pinpointing & Interactive Visual Overlay',
        description: 'Interactive canvas highlighting critical defects, warnings, and compliant elements with pixel coordinates.',
        details: [
          'Dynamic bounding boxes and segmentation masks highlighting precise defect locations.',
          'Verification of compliant structural elements to document build quality alongside defects.',
          'Unique tracking IDs (DEF-01, DEF-02) linking detections directly to inspection logs.',
        ],
        technicalBadges: ['Interactive Bounding Boxes', 'Pinpointing Overlay', 'Visual Proof Anchoring'],
      },
      {
        title: '2. Severity Matrix & Risk Classification',
        description: 'Standardized severity grading dictating required administrative and structural actions.',
        details: [
          'Critical (Red): Structural stability threat, life-safety hazard, or unapproved pour state. Action: Immediate Stop-Work and Non-Conformance Report (NCR).',
          'Medium (Orange): Functional/thermal defect or excessive masonry tolerance. Action: Mandatory rectification prior to next inspection stage.',
          'Minor / Warning (Yellow): Finishing imperfection with zero structural threat.',
          'Compliant (Green): 100% compliant with SBC specifications.',
        ],
        technicalBadges: ['Severity Matrix', 'Automated NCR Trigger', 'Stop-Work Protocol', 'Risk Scoring'],
      },
      {
        title: '3. Engineering Rationale & Failure Mechanics',
        description: 'Scientific explanation of deterioration mechanisms for contractors and consultants.',
        details: [
          'Detailed degradation mechanics: e.g., how inadequate concrete cover induces carbonation, rebar oxidation (2.5x volume expansion), and concrete spalling.',
          'Energy & Moisture impact: how thermal bridges cause condensation, mold, and elevated power consumption.',
        ],
        technicalBadges: ['Engineering Physics', 'Degradation Mechanics', 'Structural Rationale'],
      },
      {
        title: '4. Actionable Remediation Method Statements',
        description: 'Step-by-step engineering procedures utilizing SASO/ASTM approved materials.',
        details: [
          'Prescribed repair methods (low-viscosity structural epoxy injection, polymer mortar R4, concrete jacketing).',
          'Approved materials specification complying with Saudi SASO / ASTM standards.',
          'Sequential execution steps, safety requirements, and QA/QC re-inspection criteria.',
        ],
        technicalBadges: ['Actionable Method Statement', 'SASO Approved Materials', 'Step-by-Step Remediation'],
      },
    ],
  },
  {
    id: 'reliability_accuracy',
    number: '05',
    title: 'Engineering Reliability & Human-in-the-Loop',
    subtitle: 'Decision Governance, Multi-Tier Verification, and Certified Oversight',
    icon: 'ShieldCheck',
    summary: 'Stringent verification guardrails preventing hallucinations and guaranteeing audit-proof engineering decisions.',
    subsections: [
      {
        title: 'Confidence Scoring & Anti-Hallucination Guardrails',
        description: 'Probabilistic scoring ensuring only verified findings are certified.',
        details: [
          'Strict 85% confidence threshold combined with exact SBC clause semantic alignment.',
          'Uncertainty Quantification: Prompts the inspector to capture a 90-degree orthogonal photo with a calibration marker if geometry is ambiguous.',
          'Anti-Hallucination Guardrails: Restricts reasoning strictly to verified Saudi Building Code text.',
        ],
        technicalBadges: ['Confidence Threshold > 85%', 'Hallucination Guardrails', 'Uncertainty Estimation'],
      },
      {
        title: 'Human-in-the-Loop Engineering Oversight',
        description: 'Empowers certified engineers with full editorial control and legal signatory status.',
        details: [
          'Supervising engineers (registered with the Saudi Council of Engineers) can adjust bounding boxes or severity ratings.',
          'Immutable audit trail recording digital signatures, timestamps, and GPS coordinates.',
          'Continuous active learning feeding engineer-approved corrections back into model fine-tuning.',
        ],
        technicalBadges: ['Human-in-the-Loop', 'Saudi Council of Engineers', 'Immutable Audit Trail'],
      },
    ],
  },
  {
    id: 'report_structure',
    number: '06',
    title: 'Output Report Structure & Certification',
    subtitle: 'Official, printable, and exportable inspection reports compliant with Balady & SBC standards',
    icon: 'FileText',
    summary: 'A formal engineering document exported as high-resolution PNG or PDF with QR code verification and method statements.',
    subsections: [
      {
        title: 'Standardized Certified Report Components',
        description: 'Standard layout suitable for submission to Balady and municipal engineering authorities.',
        details: [
          'Official Header & Project Metadata: Airport Name, Company, City, Supervising Engineer, and Document ID.',
          'Executive Scorecard: Overall compliance score (0-100%), approval verdict badge, and defect severity tally.',
          'Computer-Vision Annotated Imagery: High-resolution visual proof with bounding boxes and clause tags.',
          'Comprehensive Findings Table: Itemized defect descriptions, violated SBC clauses, technical risks, and rectification plans.',
          'Site Engineer Directives: Binding prerequisites prior to concrete pouring authorization.',
          'Digital Signature & QR Code Verification: Instant tamper-proof verification via cloud repository.',
        ],
        technicalBadges: ['Official Inspection Stamp', 'Dynamic QR Verification', 'Interactive PNG/PDF Export', 'Executive Scorecard'],
      },
    ],
  },
  {
    id: 'challenges_solutions',
    number: '07',
    title: 'Site Challenges & Technical Solutions',
    subtitle: 'Overcoming harsh weather, dust, perspective distortion, and complex code interpretations',
    icon: 'AlertTriangle',
    summary: 'Advanced computer-vision and AI techniques engineered specifically for construction sites in Saudi Arabia.',
    subsections: [
      {
        title: 'Environmental & Imaging Solutions',
        description: 'Addressing extreme sunlight, desert dust, and tight formwork enclosures.',
        details: [
          'Challenge 1: Blinding sunlight & deep shadows -> Solution: Multi-Exposure Fusion revealing rebar details in dark formwork.',
          'Challenge 2: Airborne dust & aggregate residue -> Solution: AI Dehazing and filtering trained on Saudi construction datasets.',
          'Challenge 3: Tight angles & perspective distortion -> Solution: Homography and Inverse Perspective Mapping ensuring metric accuracy.',
        ],
        technicalBadges: ['Multi-Exposure Fusion', 'Dehazing AI', 'Homography Correction', 'Field-Tested Datasets'],
      },
      {
        title: 'Complex Multi-Code Disambiguation',
        description: 'Resolving overlapping structural, seismic, and civil defense requirements.',
        details: [
          'Challenge: Overlapping structural and fire life-safety requirements across occupancy classifications.',
          'Solution: Hybrid expert rule engine + semantic reasoning contextualizing clauses to exact building classifications.',
        ],
        technicalBadges: ['Expert Rule Engine', 'Contextual Logic Trees', 'Multi-Code Cross Validation'],
      },
    ],
  },
];

export function getConceptualBlueprint(language: 'ar' | 'en'): ConceptSection[] {
  return language === 'en' ? CONCEPTUAL_BLUEPRINT_EN : CONCEPTUAL_BLUEPRINT_AR;
}

export const CONCEPTUAL_BLUEPRINT_AR: ConceptSection[] = [
  {
    id: 'objective',
    number: '01',
    title: 'وصف الهدف الرئيسي والقيمة المضافة للمنظومة',
    subtitle: 'رقمنة وأتمتة التفتيش الهندسي ومطابقة الكود السعودي للبناء (SBC)',
    icon: 'Target',
    summary: 'تأسيس بنية تحتية ذكية للتحقق الهندسي الفوري بالرؤية الحاسوبية، ترفع كفاءة وموثوقية أعمال الرقابة الإنشائية والمعمارية في مشاريع رؤية السعودية 2030 ومنصة بلدي.',
    subsections: [
      {
        title: 'القيمة الجوهرية لقطاع التشييد والبناء بالمملكة العربية السعودية',
        description: 'التحول من التفتيش البصري البشري التقليدي (الذي يعتمد على الاجتهاد الفردي وعرضة للسهو والتقديرات غير الموحدة) إلى نظام ذكاء اصطناعي سيادي فائق الدقة، قادر على التدقيق الآني للصور الهندسية ومطابقتها نصياً وهندسياً مع بنود الكود السعودي للبناء (SBC).',
        details: [
          'تقليص زمن الفحص الميداني من ساعات إلى ثوانٍ معدودة لكل عنصر إنشائي.',
          'الربط الاستباقي مع منصة "بلدي" واللجنة الوطنية لكود البناء السعودي لضمان التزام المقاولين والاستشاريين.',
          'حماية الأرواح والاستثمارات من خلال الكشف المبكر عن العيوب الخرسانية والإنشائية والحرارية قبل انتقال المشروع للمراحل اللاحقة أو إخفاء العيوب.',
          'تمكين المفتشين والمهندسين حديثي التخرج من اتخاذ قرارات حاسمة مدعومة بالبند الدقيق وطريقة المعالجة المعتمدة.',
        ],
        technicalBadges: ['رؤية المملكة 2030', 'منصة بلدي', 'اللجنة الوطنية لكود البناء', 'شهادة الإشغال الفوري'],
      },
      {
        title: 'الفئات المستهدفة وحالات الاستخدام (Use Cases)',
        description: 'صُممت المنظومة لتخدم مختلف الجهات الفاعلة في قطاع البناء في السعودية عبر واجهات متخصصة وصلاحيات محددة.',
        details: [
          'المكاتب الهندسية الاستشارية (مهندسو الإشراف والمطابقة وضبط الجودة QA/QC).',
          'مفتشو أمانات المناطق والبلديات الفرعية (لجان إصدار شهادات إتمام البناء والإشغال).',
          'شركات المقاولات والتطوير العقاري (الفحص الذاتي المستمر قبل طلب فحص الاستشاري).',
          'شركات التأمين على العيوب الخفية (Inherent Defects Insurance - IDI) لتقييم المخاطر الفنية.',
          'المواطنون والمطورون الأفراد للتأكد من سلامة بناء مساكنهم الخاصة.',
        ],
        technicalBadges: ['مكاتب استشارية', 'أمانات البلديات', 'التأمين ضد العيوب الخفية', 'المقاولون'],
      },
    ],
    architecturalDiagram: {
      nodes: [
        { id: 'site_photo', label: 'التقاط الصورة الميدانية (Site Image)', role: 'كاميرا المفتش / الطائرة المسيرة (Drone)', type: 'input' },
        { id: 'cv_engine', label: 'محرك الرؤية الحاسوبية المتعدد المهام (CV Engine)', role: 'استخلاص المعالم والكيانات والأبعاد', type: 'ai' },
        { id: 'sbc_rag', label: 'محرك المعرفة والاسترجاع (SBC Semantic Knowledge RAG)', role: 'قاعدة بيانات متجهة لكافة أكواد SBC', type: 'database' },
        { id: 'compliance_eval', label: 'مقيّم الامتثال الهندسي (Compliance Evaluator)', role: 'مقارنة الشروط والتفاوتات المسموحة', type: 'process' },
        { id: 'official_report', label: 'تقرير التفتيش الهندسي المعتمد (Certified Report)', role: 'QR Code + بنود المخالفة + خطة العلاج', type: 'output' },
      ],
      connections: [
        { from: 'site_photo', to: 'cv_engine', label: 'إرسال الصورة' },
        { from: 'cv_engine', to: 'compliance_eval', label: 'الكيانات والعيوب المرصودة' },
        { from: 'sbc_rag', to: 'compliance_eval', label: 'بنود وتفاوتات SBC' },
        { from: 'compliance_eval', to: 'official_report', label: 'توليد التقرير والقرار' },
      ],
    },
  },
  {
    id: 'computer_vision',
    number: '02',
    title: 'مكونات نظام الرؤية الحاسوبية (Computer Vision Components)',
    subtitle: 'الهندسة البصرية، التجزئة الدلالية، تقدير الأبعاد، وكشف الانحرافات',
    icon: 'Eye',
    summary: 'معمارية هجينة تدمج نماذج المحولات البصرية Vision Transformers (ViT) والشبكات الالتفافية Convolutional Networks مع خوارزميات المعايرة البصرية Photogrammetry.',
    subsections: [
      {
        title: '1. آلية إدخال الصور واستقبال البيانات الميدانية',
        description: 'يدعم النظام قنوات إدخال متعددة مع معالجة تمهيدية ذكية لضمان موثوقية التحليل تحت مختلف الظروف الميدانية.',
        details: [
          'التقاط مباشر عبر كاميرا الجوال/الجهاز اللوحي للمفتش مع مستشعرات الجيروسكوب وLiDAR (للأجهزة الداعمة) لتسجيل زوايا الميل وعمق المسافة.',
          'الرفع من معرض الصور أو من ملفات مسح كاميرات الـ Drone والـ 360-Degree Spherical Cameras.',
          'الصيغ المدعومة: JPEG, PNG, HEIC, TIFF, WebP, بالإضافة إلى سحب النقاط ثلاثية الأبعاد (Point Clouds / LAS) ومخططات DWG/PDF لربط الموقع بالمخطط.',
          'طبقة المعالجة المسبقة التلقائية: تصحيح التعريض الضوئي الساطع (HDR)، إزالة ضباب الغبار، وضبط التباين اللوني (Adaptive Histogram Equalization).',
        ],
        technicalBadges: ['LiDAR Integration', 'Gyroscope Orientation', 'HDR Enhancement', 'Drone Feed'],
      },
      {
        title: '2. قدرات التحليل البصري وتصنيف الكيانات الإنشائية',
        description: 'تصنيف وتجزئة دقيقة لكافة العناصر الإنشائية والمعمارية والكهروميكانيكية.',
        details: [
          'العناصر الإنشائية الخرسانية: القواعد المنفصلة والمشتركة، الرقاب، الميدات، الأعمدة (مستطيلة/دائرية)، الكمرات، البلاطات (مصمتة/هردي/فلات سلاب)، الجدران الاستنادية وحوائط القص.',
          'تسليح الخرسانة (Rebar Analysis): أقطار الأسياخ (Estimation)، تباعد الكانات والرباط، أقفال الكانات (135° Hooks)، طول أسياخ التشريك (Lap Splices)، وتوزيع البسكويت الفاصل.',
          'المباني والتشطيبات: جدران البلوك (الأسمنتي، الأحمر، البركاني، الخفيف AAC)، العتبات الخرسانية، فواصل التمدد، شبك اللياسة، وطبقات العزل المائي والحراري (XPS/PU).',
          'أنظمة السلامة والـ MEP: مجاري التكييف، مسارات الهروب وعروض الأبواب، كواشف الدخان، رشاشات الحريق، وسدادات اختراقات الحريق (Firestop Penetrations).',
        ],
        technicalBadges: ['Semantic Segmentation', 'Instance Segmentation', 'YOLO-v11 / Mask-RCNN', 'Segment Anything Model (SAM)'],
      },
      {
        title: '3. التعرف على الأبعاد والمقاسات وتقدير المسافات (Metric Vision)',
        description: 'استنتاج الأبعاد الهندسية الحقيقية من الصور ثنائية الأبعاد عبر خوارزميات المعايرة البصرية المتقدمة.',
        details: [
          'طريقة المرجع الفيزيائي النسبي (Reference Marker / AR Marker): التعرف على شريط القياس، لوحة التفتيش المرجعية الموحدة (SBC Calibration Card 10x10 cm)، أو عناصر قياسية معلومة الأبعاد كأبعاد البلوك القياسي (20x20x40 cm).',
          'استغلال مستشعرات العمق (ToF & Depth Sensors): حساب المسافة البؤرية وإسقاط النقطة على الفضاء ثلاثي الأبعاد لحساب التباعد الحقيقي بالميليمتر بدقة ±2 ملم.',
          'تقدير الزوايا والعمودية والتسوية: كشف خطوط التوازي والعمودية بواسطة خوارزميات Hough Transform وVanishing Points لكشف ميول الأعمدة والجدران (Plumbness Tolerance).',
        ],
        technicalBadges: ['Photogrammetry', 'ToF Depth Estimation', 'Vanishing Point Analysis', 'Hough Transform'],
      },
      {
        title: '4. كشف الانحرافات والتشوهات الهندسية (Anomaly & Defect Detection)',
        description: 'رصد دقيق لكافة الانحرافات عن المعايير الهندسية القياسية والمخططات التصميمية.',
        details: [
          'التعشيش والانفصال الحبيبي (Honeycombing & Voids): تحديد مساحة التعشيش وعمقه ودرجة كشف أسياخ التسليح.',
          'الشروخ السطحية والإنشائية (Crack Morphology): قياس عرض الشرخ بالبكسل وتحويله للميليمتر، وتصنيف نمط الشرخ (شرخ قص 45°، شرخ عزم رأسي، شرخ انكماش عشوائي، شرخ هبوط تفاضلي).',
          'الصدأ والتآكل (Corrosion & Spalling): كشف تآكل الغطاء الخرساني وانتفاخ صدأ الحديد وتغير لون الخرسانة.',
          'الجسور الحرارية وتسريب المياه: الكشف البصري لعدم استمرارية ألواح العزل أو وجود بقع الرطوبة والأملاح الإزهارية (Efflorescence).',
        ],
        technicalBadges: ['Crack Morphometry', 'Corrosion Classifier', 'Defect Bounding Boxes', 'Multi-Scale Feature Pyramid'],
      },
    ],
  },
  {
    id: 'sbc_knowledge_base',
    number: '03',
    title: 'قاعدة بيانات ومعرفة الكود السعودي للبناء (SBC Knowledge Base)',
    subtitle: 'الأنطولوجيا الهندسية، محرك الاسترجاع المتجهي RAG، والربط الذكي بالبنود',
    icon: 'BookOpen',
    summary: 'قاعدة بيانات معرفية مهيكلة تغطي شجرة أكواد البناء السعودية كاملة مع ربط دلالي متجهي فوري لكل عيب بالبند النظامي والاشتراط الفني.',
    subsections: [
      {
        title: 'نطاق التغطية الشاملة لأكواد البناء السعودية',
        description: 'تكامل كامل مع جميع إصدارات وتحديثات الكود السعودي للبناء المعتمدة.',
        details: [
          'SBC 201: الكود المعماري العام (الاشتراطات المعمارية، الارتدادات، المناسيب، التهوية، متطلبات ذوي الإعاقة).',
          'SBC 301 - SBC 306: حزمة الأكواد الإنشائية (SBC 304 الخرسانة المسلحة، SBC 305 المباني الطوبية، SBC 303 التربة والأساسات، SBC 306 المنشآت الفولاذية).',
          'SBC 801: كود الحماية والوقاية من الحرائق والسلامة العامة ومسارات الإخلاء.',
          'SBC 601 / SBC 602: كود كفاءة الطاقة والعزل الحراري للمباني السكنية وغير السكنية ومحددات الـ U-Value.',
          'SBC 401 & SBC 501: الكود الكهربائي والكود الميكانيكي وتمديدات التهوية ومجاري الهواء.',
          'SBC 701 & SBC 702: كود التمديدات الصحية ومعالجة المياه والصرف.',
          'SBC 1101 & SBC 1102: الكود السعودي للمباني السكنية وتطبيقات الفلل المستقلة.',
        ],
        technicalBadges: ['SBC 201-1102', 'SASO Standards', 'Saudi Civil Defense', 'MoMAH Guidelines'],
      },
      {
        title: 'آلية التكامل والتحديث اللحظي للكود (Continuous Sync)',
        description: 'هندسة معمارية تضمن بقاء النظام مواكباً لكافة التعاميم والتعديلات الصادرة عن اللجنة الوطنية لكود البناء السعودي.',
        details: [
          'تحويل نصوص الكود وجداوله ومخططاته التفصيلية إلى نموذج معرفي هندسي متجهي (Vector Embeddings + Graph Knowledge Base).',
          'تحديث دوري مؤتمت متزامن مع قرارات التعديل والاستثناءات الصادرة من اللجنة الوطنية ووزارة البلديات والإسكان.',
          'محرك بحث دلالي هجين (Hybrid Dense + Sparse Semantic Search) يسترجع البند الدقيق بناءً على الوصف البصري والكيان الهندسي المرصود.',
        ],
        technicalBadges: ['Vector Database', 'Knowledge Graphs', 'Hybrid Search', 'Continuous Ingestion Pipeline'],
      },
      {
        title: 'ربط الملاحظات بالبنود والجداول النظامية',
        description: 'ربط كل عيب برقم البند، عنوانه، نصه الصريح، الحد الأدنى/الأقصى المسموح، والتفاوت المعياري (Tolerance).',
        details: [
          'مثال: رصد عدم وجود بسكويت فاصل -> ربط تلقائي بـ SBC 304 جدول 20.6.1.3.1 (الحد الأدنى 40 ملم للأعمدة).',
          'مثال: رصد تباعد كانات زائد -> ربط تلقائي بـ SBC 304 بند 25.7.2 (شروط التباعد الأقصى 16x قطر السيخ).',
          'مثال: رصد انقطاع العزل الحراري -> ربط تلقائي بـ SBC 601 بند 5.3.1 وجداول معاملات الانتقال الحراري.',
        ],
        technicalBadges: ['Exact Clause Citation', 'Tolerance Mapping', 'Audit Trail', 'Legal Proof'],
      },
    ],
  },
  {
    id: 'analysis_mechanism',
    number: '04',
    title: 'آلية التحليل وتوليد المخرجات (Analysis & Output Mechanism)',
    subtitle: 'سرد الملاحظات، تصنيف درجات الخطورة، والتفسير الإنشائي، وخطط المعالجة',
    icon: 'Cpu',
    summary: 'منهجية تحليلية متعددة المستويات تحوّل الملاحظات البصرية إلى قرارات هندسية حاسمة مدعمة بالأدلة والتوصيات العلاجية القابلة للتنفيذ المباشر.',
    subsections: [
      {
        title: '1. سرد الملاحظات الدقيقة وتحديد الإحداثيات البصرية',
        description: 'عرض تفاعلي على الصورة الأصلية مع تسليط الضوء على مناطق العيوب والملاحظات الإيجابية.',
        details: [
          'توليد صناديق إحاطة (Bounding Boxes) وأقنعة تلوين قطاعية (Segmentation Masks) تحدد موضع العيب بدقة على الصورة.',
          'تمييز الملاحظات المطابقة (Positive Compliant Elements) لتوثيق جودة التنفيذ إلى جانب رصد العيوب.',
          'ترقيم تسلسلي فريد لكل ملاحظة (DEF-01, DEF-02) لربطه المباشر بتقرير التفتيش وجداول الاستلام.',
        ],
        technicalBadges: ['Interactive Bounding Boxes', 'Pinpointing Overlay', 'Visual Proof Anchoring'],
      },
      {
        title: '2. مصفوفة تصنيف العيوب ومستويات الخطورة',
        description: 'تصنيف معياري للعيوب يحدد مستوى الاستجابة الهندسية المطلوبة والإجراء الإداري المرتبط بها.',
        details: [
          'حرج (Critical - Red): عيب يهدد السلامة الإنشائية أو سلامة الأرواح أو يمثل مخالفة صريحة لاشتراطات الدفاع المدني أو يحجب استلام مرحلة صب الخرسانة. الإجراء: إيقاف فوري وإصدار إشعار عدم مطابقة (NCR).',
          'متوسط (Medium - Orange): عيب وظيفي أو قصور في كفاءة الطاقة والعزل أو تفاوت زائد في أعمال المباني والتشطيبات. الإجراء: تصحيح إلزامي قبل طلب استلام المرحلة التالية.',
          'بسيط / تحذيري (Minor/Warning - Yellow): ملاحظة تشطيبية أو تفاوت طفيف لا يؤثر على الأداء الإنشائي أو السلامة العامة.',
          'مطابق ومعتمد (Compliant - Green): عنصر منفذ بجودة ممتازة ومطابق بنسبة 100% لبنود الكود السعودي.',
        ],
        technicalBadges: ['Severity Matrix', 'Automated NCR Trigger', 'Stop-Work Protocol', 'Risk Scoring'],
      },
      {
        title: '3. التفسير الهندسي لسبب الخطأ ومخاطره الفنية',
        description: 'تقديم تعليل علمي وهندسي رصين يشرح للمهندس والمقاول والمالك تداعيات العيب.',
        details: [
          'شرح ميكانيكا الانهيار أو التدهور: مثلاً كيف يؤدي نقص الغطاء الخرساني إلى كربنة الخرسانة (Carbonation)، ثم صدأ حديد التسليح وتمدد حجمه بمقدار 2.5 مرة، مما يولد إجهادات شد تفتت الخرسانة وتسقط الغطاء.',
          'شرح الأثر الطاقي: كيف يسبب الجسر الحراري تكثفاً داخلياً للرطوبة وتكون العفن وزيادة فاتورة الكهرباء بنسبة 30%.',
        ],
        technicalBadges: ['Engineering Physics', 'Degradation Mechanics', 'Structural Rationale'],
      },
      {
        title: '4. بروتوكول اقتراح طرق العلاج والإجراءات التصحيحية (Method Statements)',
        description: 'توصيات هندسية عملية خطوة بخطوة لمعالجة العيب بأفضل الممارسات والمواد المعتمدة.',
        details: [
          'تحديد اسم طريقة العلاج المعتمدة (مثل: حقن الشروخ بالإيبوكسي الإنشائي منخفض اللزوجة، التلبيس الخرساني Jacketing، اللياسة البوليمرية R4).',
          'قائمة المواد الموصى بها ومواصفاتها وفق المعايير السعودية SASO / ASTM.',
          'خطوات التنفيذ الميدانية المتسلسلة وشروط السلامة والتحقق من جودة الإصلاح بعد المعالجة.',
        ],
        technicalBadges: ['Actionable Method Statement', 'SASO Approved Materials', 'Step-by-Step Remediation'],
      },
    ],
  },
  {
    id: 'reliability_accuracy',
    number: '05',
    title: 'متطلبات الدقة والموثوقية الهندسية (Accuracy & Reliability)',
    subtitle: 'حوكمة القرارات، التحقق متعدد المستويات، ونظام الإنسان في الحلقة (Human-in-the-Loop)',
    icon: 'ShieldCheck',
    summary: 'معايير صارمة تمنع التحريف والتفسير الخاطئ، وتضمن التزام المخرجات بالمرجعيات الهندسية المعتمدة مع نسبة ثقة كمية قابلة للتدقيق.',
    subsections: [
      {
        title: 'معايير التحقق من صحة التحليل وتقييم الثقة (Confidence Scoring)',
        description: 'حساب معامل الثقة الاحتمالي لكل كشف واستبعاد الاستنتاجات غير المؤكدة.',
        details: [
          'مستوى ثقة أدنى (Threshold): لا يتم اعتماد أي مخالفة إلا إذا تجاوز معامل ثقة النموذج البصري 85% مع وجود تطابق دلالي كامل مع بند الكود.',
          'تقدير عدم اليقين (Uncertainty Quantification): في حال وجود زوايا تصوير مبهمة أو إضاءة غير كافية، يُشعر النظام المفتش بضرورة التقاط صورة إضافية بزاوية 90 درجة مع علامة قياس واضحة بدلاً من التخمين.',
          'منع التوليد العشوائي (Anti-Hallucination Guardrails): تقييد استنتاجات الذكاء الاصطناعي الصارم بنصوص وجداول كود البناء السعودي المحفوظة في قاعدة المعرفة المعتمدة فقط.',
        ],
        technicalBadges: ['Confidence Threshold > 85%', 'Hallucination Guardrails', 'Uncertainty Estimation'],
      },
      {
        title: 'نظام التدقيق الهندسي البشري التشاركي (Human-in-the-Loop)',
        description: 'إشراك المهندس المفتش والاستشاري كمرجعية تصديق نهائية تضمن المسؤولية القانونية.',
        details: [
          'إمكانية تعديل حدود الصناديق البصرية أو تصنيف العيوب من قِبل المهندس المشرف المسجل في الهيئة السعودية للمهندسين.',
          'حفظ سجل التعديلات والتدقيق (Audit Trail) موثقاً بالختم الرقمي والتوقيع المعتمد وتاريخ الفحص وموقع الـ GPS.',
          'استخدام ملاحظات المهندسين المعتمدة لتغذية النموذج وإعادة تدريبه وتحسين دقته باستمرار (Continuous Active Learning).',
        ],
        technicalBadges: ['Human-in-the-Loop', 'Saudi Council of Engineers', 'Immutable Audit Trail'],
      },
    ],
  },
  {
    id: 'report_structure',
    number: '06',
    title: 'تصور وهيكل التقرير الهندسي الناتج (Output Report Structure)',
    subtitle: 'تقارير رسمية تفاعلية وقابلة للطباعة والتصدير مطابقة لمعايير البلديات واللجنة الوطنية',
    icon: 'FileText',
    summary: 'وثيقة هندسية قانونية متكاملة تصدر بصيغة PDF تفاعلية وبوابة إلكترونية تتضمن كافة الأدلة المرئية والبنود وخطة التصحيح والاعتماد.',
    subsections: [
      {
        title: 'مكونات التقرير الهندسي الشامل',
        description: 'هيكلية نموذجية للتقرير المعتمد القابل للرفع على منصة بلدي أو إرفاقه في ملف المشروع.',
        details: [
          'الترويسة الرسمية وبيانات المشروع: اسم المشروع، رقم رخصة البناء، رقم المخطط والقطعة، اسم المالك، الاستشاري المشرف، المقاول المنفذ، وتاريخ وساعة التفتيش وإحداثيات الـ GPS.',
          'ملخص الأداء الهندسي (Executive Dashboard): مؤشر الامتثال الإجمالي (0-100%)، شارة القرار (معتمد / مرفوض / معتمد بتحفظات)، وتعداد العيوب مصنفة حسب الخطورة.',
          'الصور الأصلية المعززة بالرؤية الحاسوبية: الصورة مع تحديد دقيق لمناطق العيوب وتكبير بؤري (Zoom-in Insets) مع مقياس الرسم المقدر.',
          'جدول العيوب والمخالفات التفصيلي: متضمناً رقم العيب، الوصف الدقيق، كود وبند SBC المخالف، التفسير الفني، وطريقة المعالجة والمواد المطلوبة.',
          'التوجيهات والتوصيات الموقعية لمهندس الإشراف: الإجراءات الإلزامية قبل صب الخرسانة أو قبل مرحلة الاستلام التالية.',
          'ختم الاعتماد الرقمي ورمز الاستجابة السريعة (QR Code): للتحقق الفوري من صحة التقرير وعدم التلاعب به من خلال السحابة الحكومية.',
        ],
        technicalBadges: ['Official Inspection Stamp', 'Dynamic QR Verification', 'Interactive PDF Export', 'Executive Scorecard'],
      },
    ],
  },
  {
    id: 'challenges_solutions',
    number: '07',
    title: 'التحديات المحتملة والحلول المقترحة (Challenges & Solutions)',
    subtitle: 'معالجة التحديات البيئية والميدانية وتفسير الكودات المعقدة في بيئة البناء السعودية',
    icon: 'AlertTriangle',
    summary: 'حلول تقنية وهندسية متقدمة للتغلب على تحديات الإضاءة القاسية، الغبار والرمال، الزوايا الضيقة، وتفسير الاستثناءات الهندسية المركبة.',
    subsections: [
      {
        title: 'تحديات بيئة الموقع وجودة الصور والحلول التقنية',
        description: 'طرق التغلب على الظروف المناخية القاسية ومواقع العمل في المملكة.',
        details: [
          'التحدي 1: أشعة الشمس الحارقة والظلال الحادة المعتمة (High Dynamic Range) -> الحل: تقنية Multi-Exposure Fusion ومعالجة الظلال آلياً لإظهار تفاصيل حديد التسليح داخل القوالب المعتمة.',
          'التحدي 2: الغبار العالق وبقايا الركام والرمال على أسطح الخرسانة -> الحل: خوارزميات فك تشويش الرؤية (Dehazing & Dust Filtering) وتدريب النماذج على مئات آلاف الصور الميدانية الحقيقية في البيئة السعودية.',
          'التحدي 3: الزوايا الضيقة وتشويه المنظور البصري (Perspective Distortion) -> الحل: تصحيح المنظور ثلاثي الأبعاد (Homography & Inverse Perspective Mapping) لضمان القياس الدقيق للمسافات.',
        ],
        technicalBadges: ['Multi-Exposure Fusion', 'Dehazing AI', 'Homography Correction', 'Field-Tested Datasets'],
      },
      {
        title: 'تحديات التفسير الدقيق للكودات الهندسية المركبة',
        description: 'معالجة البنود المتداخلة والاستثناءات المشروطة بحجم المنشأة أو نوع الإشغال.',
        details: [
          'التحدي: تداخل اشتراطات الكود الإنشائي مع كود الزلازل أو متطلبات الدفاع المدني الخاصة بنوع الإشغال (Residential vs Commercial vs Industrial).',
          'الحل: محرك شجرة قرارات هندسية هجين (Rule-Based Expert Engine + Semantic LLM Reasoning) يطلب من المستخدم تحديد تصنيف المبنى وعدد الطوابق في بداية الفحص لتطبيق الاشتراطات الدقيقة الخاصة به دون تعارض.',
        ],
        technicalBadges: ['Expert Rule Engine', 'Contextual Logic Trees', 'Multi-Code Cross Validation'],
      },
    ],
  },
];
