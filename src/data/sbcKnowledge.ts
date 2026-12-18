import { SBCCodeChapter, SBCFullClause } from '../types';

export const SBC_CHAPTERS_AR: SBCCodeChapter[] = [
  {
    code: 'SBC 304',
    nameAr: 'كود المنشآت الخرسانية المسلحة',
    nameEn: 'Saudi Concrete Code',
    icon: 'Building2',
    description: 'يحدد المتطلبات والمعايير الفنية لتصميم وتنفيذ ومعاينة كافة العناصر الخرسانية المصبوبة بالموقع ومسبقة الصب، واشتراطات حديد التسليح والغطاء الخرساني.',
    primaryClauses: [
      {
        number: 'بند 20.6.1.3',
        title: 'الحد الأدنى للغطاء الخرساني لحديد التسليح (Concrete Cover)',
        requirement: 'يجب ألا يقل الغطاء الخرساني عن 75 ملم للخرسانة المصبوبة في التربة مباشرة، وعن 50 ملم للأسطح المعرضة للعوامل الجوية، و40 ملم للأعمدة والكمرات المحمية، و20 ملم للبلاطات الداخلية.',
        tolerance: 'التفاوت المسموح: لا يتجاوز -5 ملم للسمك الأقل من 200 ملم، و-10 ملم للعناصر الأكبر.',
        commonDefects: ['ظهور أسياخ التسليح السفلية', 'نقص استخدام البسكويت الخرساني (Spacers)', 'صدأ وتآكل حديد التسليح السطحي'],
        riskLevel: 'critical',
      },
      {
        number: 'بند 25.7.2',
        title: 'تباعد وأربطة كانات الأعمدة الخرسانية (Ties Spacing)',
        requirement: 'الحد الأقصى للتباعد الرأسي بين الكانات يجب ألا يتجاوز: 16 ضعف قطر السيخ الطولي، أو 48 ضعف قطر الكانة، أو البعد الأصغر للعمود، مع التكثيف الإلزامي في أول وآخر 50 سم.',
        tolerance: 'التفاوت المسموح في موضع الكانة: ±12 ملم.',
        commonDefects: ['غياب التكثيف في مناطق الوصلات والمفاصل اللدنة', 'تباعد مفرط بين الكانات', 'أربطة سلكية غير مشدودة أو كانات مقطوعة'],
        riskLevel: 'critical',
      },
      {
        number: 'بند 26.5.3',
        title: 'معالجة التعشيش والفجوات الخرسانية (Honeycombing)',
        requirement: 'يمنع صب الخرسانة بارتفاع سقوط حر يتجاوز 1.5 متر لمنع الانفصال الحبيبي. يجب معالجة أي تعشيش بمونة إصلاح بوليمرية غير منكمشة مسبقة التقييم بعد إزالة الأجزاء الضعيفة وفحص واعتماد المهندس المراقب.',
        tolerance: 'غير مسموح بوجود تعشيش نافذ أو كاشف لحديد التسليح الرئيسي.',
        commonDefects: ['تعشيش عند أسفل الأعمدة', 'جيوب هوائية نتيجة سوء الهز أو كثافة التسليح', 'تفريغ خرساني غير متجانس'],
        riskLevel: 'critical',
      },
      {
        number: 'بند 24.2.3',
        title: 'حدود اتساع الشروخ في العناصر الخرسانية (Crack Width Limits)',
        requirement: 'يجب ألا يتجاوز اتساع الشرخ السطحي 0.3 ملم في البيئات الداخلية الجافة، و0.2 ملم في البيئات الرطبة أو المعرضة للأملاح لضمان الحماية من الصدأ.',
        tolerance: 'الشروخ الإنشائية المائلة الناتجة عن قوى القص (Shear Cracks) مرفوضة قطعياً وتتطلب تدعيماً هندسياً.',
        commonDefects: ['شروخ انكماش لدنة', 'شروخ قص مائلة عند مساند الكمرات', 'شروخ هبوط تفاضلي'],
        riskLevel: 'critical',
      },
      {
        number: 'بند 25.2.1',
        title: 'الحد الأدنى للمسافات الصافية بين أسياخ التسليح (Clear Spacing)',
        requirement: 'يجب ألا تقل المسافة الصافية الأفقية بين الأسياخ المتوازية في الطبقة الواحدة عن: قطر السيخ الأكبر، أو 25 ملم، أو 1.33 ضعف المقاس الأقصى للركام الخشن لضمان انسياب الخرسانة وعدم حدوث فراغات.',
        tolerance: 'التفاوت المسموح في موضع السيخ: ±10 ملم بشرط عدم الإخلال بسماكة الغطاء الخرساني.',
        commonDefects: ['تلاصق أسياخ التسليح دون مسافات كافية لمرور الركام', 'تعشيش وانفصال حبيبي ناتج عن ضيق الفراغات'],
        riskLevel: 'critical',
      },
      {
        number: 'بند 26.11',
        title: 'المدد الدنيا لفك القوالب ومعالجة الخرسانة (Form Removal & Curing)',
        requirement: 'يحظر فك شدات جوانب الأعمدة والكمرات قبل مرور 48 ساعة، وللبلاطات والكمرات الحاملة قبل (2L + 2) يوماً وبما لا يقل عن 7 أيام مع استمرار الرش المائي اليومي والمعالجة الرطبة (Curing) لمدة لا تقل عن 7 أيام متواصلة.',
        tolerance: 'التأكد من بلوغ الخرسانة 70% على الأقل من مقاومتها التصميمية قبل فك الدعامات الحاملة.',
        commonDefects: ['فك مبكر للشدات والركائز الحاملة للأسقف', 'إهمال المعالجة المائية (الكيورينج) في الأجواء الحارة والجافة'],
        riskLevel: 'critical',
      },
    ],
  },
  {
    code: 'SBC 302',
    nameAr: 'كود اختبارات ومواد الخرسانة الجاهزة',
    nameEn: 'Concrete Materials & Testing Code',
    icon: 'TestTubes',
    description: 'المعايير الملزمة لجودة الخلطات الخرسانية الطازجة والمتصلبة، واشتراطات الصب في الأجواء الحارة بالمملكة، واختبارات الهبوط والمقاومة.',
    primaryClauses: [
      {
        number: 'بند 5.3',
        title: 'صب الخرسانة في الأجواء الحارة بالمملكة (Hot Weather Concreting)',
        requirement: 'يجب ألا تتجاوز درجة حرارة الخرسانة الطازجة عند تفريغها في الموقع 32 درجة مئوية. يلزم استخدام رقائق الثلج ورش الركام وتظليل المحطات، ويمنع إضافة الماء (Retempering) بالموقع لزيادة السيولة نهائياً.',
        tolerance: 'درجة الحرارة القصوى الملزمة نظاماً: 32° مئوية.',
        commonDefects: ['وصول خرسانة بدرجة حرارة تفوق 35°م', 'إضافة ماء عشوائي داخل مضخة الصب مما يقلل مقاومة الضغط بنسبة تفوق 30%'],
        riskLevel: 'critical',
      },
      {
        number: 'بند 6.1',
        title: 'اختبار قوام وهبوط الخرسانة الطازجة (Slump Test - ASTM C143)',
        requirement: 'يجب إجراء اختبار الهبوط لكل شاحنة خرسانة ومطابقتها مع بطاقة الإرسالية (Mix Design) المعتمدة (الهبوط المعتمد 100-150 ملم للصب العادي أو 180-220 ملم للخرسانة ذاتية الدمك).',
        tolerance: 'التفاوت المسموح في اختبار الهبوط: ±25 ملم عن القيمة المعتمدة.',
        commonDefects: ['هبوط مفرط ناتج عن زيادة الماء', 'تفريغ خرسانة جافة أو منتهية زمن الشك الابتدائي (أكثر من 90 دقيقة)'],
        riskLevel: 'medium',
      },
    ],
  },
  {
    code: 'SBC 201',
    nameAr: 'كود البناء السعودي العام - الاشتراطات التنظيمية والميدانية',
    nameEn: 'Saudi General Building Code',
    icon: 'ShieldCheck',
    description: 'الاشتراطات المعمارية والهندسية العامة والتنظيمية، ومسؤوليات المهندس المشرف، ورخص البناء، واعتماد المخططات التنفيذية بالموقع.',
    primaryClauses: [
      {
        number: 'بند 104.3',
        title: 'الإشراف الهندسي الميداني وتوافر المخططات المعتمدة (Site Supervision)',
        requirement: 'يجب تواجد المهندس المشرف المعتمد أو ممثله المؤهل أثناء كافة مراحل الصب والأعمال الحرجة، والاحتفاظ بنسخة ورقية ورقمية كاملة من المخططات التنفيذية ورخصة البناء وسجل الزيارات بالموقع.',
        tolerance: 'إلزامية وجود رخصة البناء والمخططات المعتمدة وتوقيع استلام المهندس المشرف.',
        commonDefects: ['غياب المخططات التنفيذية المعتمدة (Shop Drawings) عن الموقع', 'الصب دون محضر استلام هندسي مسبق'],
        riskLevel: 'critical',
      },
    ],
  },
  {
    code: 'SBC 801',
    nameAr: 'كود الحماية والسلامة من الحرائق',
    nameEn: 'Saudi Fire Protection Code',
    icon: 'Flame',
    description: 'يحدد اشتراطات السلامة والوقاية من الحريق في المباني، بما يشمل مسارات ومخارج الطوارئ، فواصل الحريق، وأنظمة الإنذار والإطفاء التلقائي.',
    primaryClauses: [
      {
        number: 'بند 1017.1',
        title: 'أقصى مسافة انتقال لمخارج الطوارئ (Exit Travel Distance)',
        requirement: 'يجب ألا تتجاوز أقصى مسافة انتقال من أي نقطة إلى أقرب مخرج طوارئ 60 متراً للمباني غير المزودة برشاشات مياه، أو 75 متراً للمباني المزودة بأنظمة إطفاء تلقائي.',
        tolerance: 'لا يسمح بأي تجاوز في مسافة الهروب الآمن.',
        commonDefects: ['وجود عوائق في ممرات الهروب', 'أبواب طوارئ مقفلة أو تفتح بعكس اتجاه الإخلاء', 'عدم وضوح لوحات الإرشاد المضيئة'],
        riskLevel: 'critical',
      },
      {
        number: 'بند 707.3',
        title: 'مقاومة الحريق لحوائط العزل وقواطع الفواصل (Fire Barriers)',
        requirement: 'يجب إحكام غلق كافة الفتحات واختراقات التمديدات الميكانيكية والكهربائية (Firestop Systems) بمواد معتمدة تحقق نفس درجة مقاومة الجدار للحريق (1 إلى 2 ساعة).',
        tolerance: 'عدم وجود أي فراغات أو فواصل غير معالجة حول الأنابيب والكوابل.',
        commonDefects: ['اختراقات كهروميكانيكية غير معالجة بمصدات اللهب', 'فواصل تمدد بدون مواد مقاومة للحريق'],
        riskLevel: 'critical',
      },
    ],
  },
  {
    code: 'SBC 601',
    nameAr: 'كود كفاءة الطاقة للمباني غير السكنية والتجارية',
    nameEn: 'Energy Conservation Code',
    icon: 'Zap',
    description: 'المعايير الملزمة لترشيد الطاقة والعزل الحراري للغلاف الخارجي للمبنى، وأنظمة التكييف والإنارة لتخفيض الأحمال الكهربائية.',
    primaryClauses: [
      {
        number: 'بند 5.3.1',
        title: 'معامل الانتقال الحراري للجدران والأسقف الخارجية (U-Value Limits)',
        requirement: 'يجب ألا يتجاوز معامل الانتقال الحراري الكلي (U-value) للجدران الخارجية 0.342 W/m²·K وللأسقف 0.20 W/m²·K لكافة مناطق المملكة المناخية.',
        tolerance: 'الالتزام التام بنظام الجدار المزدوج المعزول أو الألواح المعزولة المعتمدة من SASO.',
        commonDefects: ['جسور حرارية (Thermal Bridges) حول الأعمدة والكمرات', 'انقطاع طبقات العزل الحراري', 'استخدام ألواح عزل غير مطابقة للمواصفات القياسية'],
        riskLevel: 'medium',
      },
      {
        number: 'بند 5.4.2',
        title: 'عزل الزجاج والواجهات الشفافة (Fenestration SHGC & U-factor)',
        requirement: 'الواجهات الزجاجية يجب أن تكون مزدوجة (Double Glazing) مع كاسر حراري ومعامل نفاذية طاقة شمسية SHGC لا يتجاوز 0.25.',
        tolerance: 'إلزامية العزل المزدوج لجميع المباني المرخصة.',
        commonDefects: ['تركيب زجاج مفرد مخالف', 'عدم إحكام غلق فواصل الإطارات ضد تسرب الهواء والأتربة'],
        riskLevel: 'medium',
      },
    ],
  },
  {
    code: 'SBC 305',
    nameAr: 'كود أعمال المباني الطوبية والبلوك',
    nameEn: 'Saudi Masonry Code',
    icon: 'Layers',
    description: 'الاشتراطات الخاصة ببناء الجدران الحاملة وغير الحاملة، ربط البلوك بالقواطع والأعمدة، وتسليح العتبات والفواصل.',
    primaryClauses: [
      {
        number: 'بند 6.2.1',
        title: 'ربط الجدران بالأعمدة والجسور الخرسانية (Wall Ties & Anchors)',
        requirement: 'يجب تثبيت كانات ربط مجلفنة (Wall Ties) بين جدران البلوك والأعمدة الخرسانية كل صفين من البلوك (كل 40 سم رأسياً) واستخدام شبك اللياسة المعدني أو الفايبر عند التقاطعات.',
        tolerance: 'عدم ترك أي جدار بدون تثبيت ميكانيكي معتمد.',
        commonDefects: ['شروخ فصل رأسية بين البلوك والأعمدة', 'غياب كانات التثبيت المجلفنة', 'عدم استخدام المونة الأسمنتية المناسبة'],
        riskLevel: 'medium',
      },
      {
        number: 'بند 8.4',
        title: 'تسليح الأعتاب والشناجات الخرسانية فوق الفتحات (Concrete Lintels)',
        requirement: 'يجب صب أعتاب خرسانية مسلحة فوق كافة فتحات الأبواب والشبابيك بركوب (Bearing Length) لا يقل عن 20 سم على كل جانب مع تسليح طولي لا يقل عن 2Φ12 وكانات Φ8 كل 15 سم.',
        tolerance: 'التفاوت في ركوب العتب: لا يقل عن 200 ملم.',
        commonDefects: ['عدم صب أعتاب فوق الأبواب أو ركوب قصير أقل من 15 سم مسبباً شروخ قطرية أعلى الفتحات'],
        riskLevel: 'medium',
      },
    ],
  },
  {
    code: 'SBC 303',
    nameAr: 'كود التربة والأساسات والجدران الاستنادية',
    nameEn: 'Soil & Foundations Code',
    icon: 'Compass',
    description: 'المعايير المحددة لأعمال الحفر والإحلال، منسوب التأسيس، قدرة تحمل التربة، وتصريف المياه الجوفية.',
    primaryClauses: [
      {
        number: 'بند 4.1.2',
        title: 'أعمال دمك التربة وطبقات الإحلال (Compaction & Soil Bearing)',
        requirement: 'يجب ألا تقل نسبة الدمك الحقلي لطبقات الإحلال والردم تحت القواعد والأرضيات عن 95% من الكثافة الجافة القصوى (Modified Proctor Test) مع التحقق باختبار Sand Cone.',
        tolerance: 'تفاوت منسوب الحفر والتأسيس لا يتجاوز ±25 ملم.',
        commonDefects: ['هبوط تفاضلي في القواعد أو الأرضيات', 'دمك غير كافٍ للتربة تحت الميدات', 'تراكم مياه جوفية غير معالجة في قاع الحفر'],
        riskLevel: 'critical',
      },
      {
        number: 'بند 5.2.3',
        title: 'عزل وحماية الأساسات ورقاب الأعمدة الملامسة للتربة (Bituminous Waterproofing)',
        requirement: 'يجب عزل كافة الأسطح الخرسانية للقواعد ورقاب الأعمدة والميدات الملامسة للتربة بدهان بيتوميني مطاطي معتمد على طبقتين متعامدتين لحماية الخرسانة وحديد التسليح من هجوم الكبريتات والأملاح.',
        tolerance: 'تغطية كاملة بنسبة 100% دون أي ثقوب أو مناطق جافة بسماكة جافة لا تقل عن 1.0 ملم.',
        commonDefects: ['ردم القواعد بدون عزل بيتوميني', 'وجود ثقوب أو تجريح في طبقة العزل أثناء الردم'],
        riskLevel: 'critical',
      },
    ],
  },
  {
    code: 'SBC 1101',
    nameAr: 'كود المباني السكنية العامة',
    nameEn: 'Residential Building Code',
    icon: 'Home',
    description: 'المتطلبات الشاملة للمباني السكنية العائلية والفلل، بما يضمن تكامل السلامة الإنشائية، الإضاءة، التهوية، والتشطيبات.',
    primaryClauses: [
      {
        number: 'بند 3.1.5',
        title: 'الارتفاع الصافي للغرف والممرات السكنية (Ceiling Heights)',
        requirement: 'يجب ألا يقل الارتفاع الصافي للغرف السكنية عن 2.70 متر وللممرات ودورات المياه عن 2.30 متر بعد احتساب الأسقف المستعارة والتشطيبات.',
        tolerance: 'التفاوت المسموح: ±20 ملم.',
        commonDefects: ['انخفاض مناسيب الجبس بورد المعلق دون الحد الأدنى', 'تعارض مسارات التكييف مع الارتفاع الصافي'],
        riskLevel: 'minor',
      },
    ],
  },
  {
    code: 'SBC 401',
    nameAr: 'كود الطرق والأرصفة الحضرية ومواصفات الأمانات',
    nameEn: 'Saudi Road & Pavements Code (SBC 401)',
    icon: 'Milestone',
    description: 'الاشتراطات الهندسية لطبقات الرصف الإسفلتية والترابية، ومعايير البلدورات والخرسانة الساندة، وفواصل التمدد، والميول والاستواء وفق SBC 401 والبلديات.',
    primaryClauses: [
      {
        number: 'بند 401.3.1',
        title: 'تصنيف طبقات الرصف ومواد الأساس والأساس المساعد (Pavement Layers Classification)',
        requirement: 'تصنيف طبقات الرصف الإنشائية: طبقة ما تحت الأساس (Subgrade)، طبقة الأساس المساعد (Aggregate Subbase - CBR ≥ 60%، دمك 98-100%)، طبقة الأساس الحجري المكسر (Aggregate Base Course - CBR ≥ 80-100%، دمك 100%)، طبقة التشريب (Prime Coat MC-70)، الطبقة الرابطة الإسفلتية، والطبقة السطحية الإسفلتية.',
        tolerance: 'نسبة الدمك الحقلية لا تقل عن 98% للأساس المساعد و100% لطبقة الأساس (AASHTO T-180).',
        commonDefects: ['نقص نسبة الدمك عن 100%', 'استخدام ركام غير مكسر أو ذو تدرج غير مطابق', 'إهمال رش طبقة التشريب MC-70'],
        riskLevel: 'critical',
      },
      {
        number: 'بند 401.4.2',
        title: 'السماكات المطلوبة لطبقات الرصف حسب التصنيف والحمولات (Pavement Thicknesses)',
        requirement: 'الالتزام بالسماكات التصميمية المعتمدة وفق فئة الطريق وحجم الحمولات المحورية (ESALs): شوارع محلية (أساس مساعد 15 سم + أساس 15 سم + رابطة 5 سم + سطحية 4 سم)، شوارع تجميعية (أساس مساعد 20 سم + أساس 15-20 سم + رابطة 6 سم + سطحية 5 سم)، شوارع شريانية ورئيسية (أساس مساعد 25-30 سم + أساس 20 سم + رابطة 7-8 سم + سطحية 5 سم). أرصفة المشاة: إنترلوك C35 بسمك 6 سم للمشاة و8 سم للسيارات فوق رمل دكة 3-5 سم وأساس مساعد 10-15 سم.',
        tolerance: 'التفاوت المسموح في سمك الطبقة المنفذة: لا يتجاوز -5 مم ولا يتجاوز النقص التراكمي في القطاع الكلي 5%.',
        commonDefects: ['نقص سماكة الطبقة السطحية عن 4-5 سم', 'هبوط بلاط الإنترلوك لعدم دمك طبقة الرمل', 'تنفيذ طبقة رابطة بسماكة ناقصة'],
        riskLevel: 'critical',
      },
      {
        number: 'بند 401.5.3',
        title: 'معايير الاستواء والمناسيب والميول الطولية والعرضية (Smoothness, Levels & Slopes)',
        requirement: 'اختبار الاستواء بالقدة 3 أمتار (3m Straightedge): التفاوت الأقصى لا يتجاوز 3 مم للطبقة السطحية، و6 مم للطبقة الرابطة، و8 مم لطبقة الأساس الحجري. الميول العرضية (Cross Slope / Camber) من 1.5% إلى 2.5% لتصريف السيول، وميول الأرصفة 1.5% إلى 2.0% باتجاه الشارع، والميل الطولي لا يقل عن 0.5% عند حوض البلدورة لمنع تجمعات المياه (Ponding).',
        tolerance: 'تفاوت منسوب السطح النهائي: ±6 مم ومطابقة تامة مع مناسيب غرف التفتيش ومصائد السيول.',
        commonDefects: ['تجمع مياه راكدة (Ponding) ملاصقة للرصيف لضعف الميول', 'تموج السطح وتفاوت بالقدة يتجاوز 6 مم', 'بروز أو هبوط أغطية المناهل عن سطح الرصف'],
        riskLevel: 'critical',
      },
      {
        number: 'بند 401.6.4',
        title: 'مواصفات البلدورات والخرسانة المساندة الظهرية (Kerbstones & Concrete Haunching)',
        requirement: 'البلدورات الخرسانية مسبقة الصب يجب أن تكون برتبة لا تقل عن C30 (مقاومة 30 ميجاباسكال، امتصاص ماء < 6%). تثبت البلدورات على فرشة خرسانية عادية C20 بسمك 10-15 سم مع صب ظهر خرساني ساند (Haunching / Backing) خلف البلدورة بارتفاع لا يقل عن ثلثي ارتفاع البلدورة بزاوية 45° لتأمينها ضد قوى الانقلاب وصدمات المركبات. كاشف البلدورة (Kerb Face Exposure) 12-15 سم للشوارع و0-2.5 سم عند منحدرات المعاقين.',
        tolerance: 'انحراف استقامة خط البلدورات: ±3 مم لكل 3 أمتار طولية.',
        commonDefects: ['غياب الظهر الخرساني الساند (Haunching) مما يؤدي لانقلاب البلدورة', 'انحراف وتموج في استقامة خط البلدورات', 'اختلال كاشف البلدورة وتفاوت المنسوب'],
        riskLevel: 'critical',
      },
      {
        number: 'بند 401.7.5',
        title: 'فواصل التمدد والهبوط والترابط في البلدورات ومسارات المشاة (Expansion & Contraction Joints)',
        requirement: 'يلزم تنفيذ فواصل تمدد (Expansion Joints) في خط البلدورات والأرصفة كل 10 إلى 15 متراً طولياً مع وضع مادة مالئة مرنة غير قابلة للامتصاص بسمك 10-15 مم ومعجون مانع لتسرب المياه، وفواصل هبوط وتحكم كل 3-5 أمتار. يتم ترويب الفواصل بين قطع البلدورات بمونة أسمنتية 1:3 بسمك 5-10 مم مع شطف الحواف (Chamfer) بانتظام.',
        tolerance: 'عرض فاصل التمدد: 10 إلى 15 مم، وفراغ المونة: 5 إلى 10 مم منتظم.',
        commonDefects: ['إهمال فواصل التمدد مما يسبب تشقق البلدورات وتحطمها في الصيف', 'فراغات متسعة وغير مروبة بين قطع البلدورات', 'عدم وضع حشوة فلين/مطاط بفواصل التمدد'],
        riskLevel: 'medium',
      },
    ],
  },
];

export const SBC_CHAPTERS_EN: SBCCodeChapter[] = [
  {
    code: 'SBC 304',
    nameAr: 'كود المنشآت الخرسانية المسلحة',
    nameEn: 'Saudi Concrete Structures Code',
    icon: 'Building2',
    description: 'Specifies engineering standards and requirements for casting, inspecting, and reinforcing all cast-in-place and precast concrete elements, including concrete cover and rebar placement.',
    primaryClauses: [
      {
        number: 'Clause 20.6.1.3',
        title: 'Minimum Concrete Cover for Reinforcement Protection',
        requirement: 'Concrete cover must not be less than 75 mm for concrete cast against earth, 50 mm for weather-exposed elements, 40 mm for protected columns and beams, and 20 mm for interior slabs.',
        tolerance: 'Allowable tolerance: -5 mm for thickness < 200 mm, and -10 mm for larger elements.',
        commonDefects: ['Bottom rebar exposure', 'Insufficient spacer blocks', 'Surface rebar oxidation and corrosion'],
        riskLevel: 'critical',
      },
      {
        number: 'Clause 25.7.2',
        title: 'Transverse Reinforcement Ties & Stirrup Spacing in Columns',
        requirement: 'Maximum tie spacing must not exceed: 16x longitudinal bar diameter, 48x tie diameter, or least column dimension, with mandatory confinement in the upper/lower 50 cm plastic hinge zones.',
        tolerance: 'Allowable tie placement tolerance: ±12 mm.',
        commonDefects: ['Missing confinement at joint regions', 'Excessive tie spacing', 'Loose or damaged wire ties'],
        riskLevel: 'critical',
      },
      {
        number: 'Clause 26.5.3',
        title: 'Concrete Segregation & Honeycombing Rectification',
        requirement: 'Concrete free-fall discharge drop height must not exceed 1.5 m. All honeycombing must be rectified with pre-approved non-shrink polymer repair mortar following consultant inspection.',
        tolerance: 'Through-section voids or exposed primary reinforcement are strictly rejected.',
        commonDefects: ['Base-of-column honeycombing', 'Air pockets from poor vibration or high rebar density', 'Inhomogeneous batching'],
        riskLevel: 'critical',
      },
      {
        number: 'Clause 24.2.3',
        title: 'Structural Crack Width Limits in Concrete Members',
        requirement: 'Surface crack width must not exceed 0.3 mm in dry interior environments, and 0.2 mm in humid or salt-exposed zones to safeguard reinforcement.',
        tolerance: 'Diagonal shear cracks at beam supports are strictly prohibited and require structural retrofitting.',
        commonDefects: ['Plastic shrinkage cracks', 'Diagonal shear cracks', 'Differential settlement cracking'],
        riskLevel: 'critical',
      },
    ],
  },
  {
    code: 'SBC 801',
    nameAr: 'كود الحماية والسلامة من الحرائق',
    nameEn: 'Saudi Fire Protection Code',
    icon: 'Flame',
    description: 'Defines mandatory fire life-safety criteria, emergency egress pathways, fire-resistant barriers, and automated detection/suppression systems.',
    primaryClauses: [
      {
        number: 'Clause 1017.1',
        title: 'Maximum Emergency Exit Travel Distance',
        requirement: 'Travel distance from any occupied point to the nearest exit must not exceed 60 m in non-sprinklered buildings, or 75 m in fully sprinklered facilities.',
        tolerance: 'Zero tolerance for exceeding travel distances or obstructing egress corridors.',
        commonDefects: ['Obstructions in exit pathways', 'Locked emergency doors', 'Non-illuminated exit signage'],
        riskLevel: 'critical',
      },
      {
        number: 'Clause 707.3',
        title: 'Firestop Penetrations & Compartmentation Barriers',
        requirement: 'All MEP wall/floor penetrations must be sealed with certified firestop systems matching the rated barrier endurance (1 to 2 hours).',
        tolerance: 'No unsealed gaps or voids around pipes and cable trays.',
        commonDefects: ['Unsealed MEP openings', 'Expansion joints lacking firestop sealant'],
        riskLevel: 'critical',
      },
    ],
  },
  {
    code: 'SBC 601',
    nameAr: 'كود كفاءة الطاقة للمباني غير السكنية والتجارية',
    nameEn: 'Energy Conservation Code',
    icon: 'Zap',
    description: 'Mandatory thermal envelope criteria, U-value thresholds, HVAC efficiency, and lighting power density to optimize electrical consumption.',
    primaryClauses: [
      {
        number: 'Clause 5.3.1',
        title: 'Building Envelope Thermal Transmittance (U-Value Limits)',
        requirement: 'Overall U-value must not exceed 0.342 W/m²·K for exterior walls and 0.20 W/m²·K for roofs across all Saudi climatic zones.',
        tolerance: 'Full compliance with SASO-certified insulated double-wall systems or insulated panels.',
        commonDefects: ['Thermal bridges around columns and beams', 'Thermal insulation gaps', 'Non-compliant insulation density'],
        riskLevel: 'medium',
      },
      {
        number: 'Clause 5.4.2',
        title: 'Glazing & Fenestration Thermal Performance (SHGC & U-factor)',
        requirement: 'Glazing must be double-glazed with thermal breaks and Solar Heat Gain Coefficient (SHGC) ≤ 0.25.',
        tolerance: 'Mandatory double glazing for all permitted commercial/institutional buildings.',
        commonDefects: ['Non-compliant single glazing', 'Unsealed window frame perimeters causing air infiltration'],
        riskLevel: 'medium',
      },
    ],
  },
  {
    code: 'SBC 305',
    nameAr: 'كود أعمال المباني الطوبية والبلوك',
    nameEn: 'Saudi Masonry Code',
    icon: 'Layers',
    description: 'Structural and non-structural masonry standards, lintel reinforcement, control joints, and mechanical ties to concrete frames.',
    primaryClauses: [
      {
        number: 'Clause 6.2.1',
        title: 'Masonry Wall Ties & Structural Concrete Column Anchors',
        requirement: 'Galvanized wall ties must anchor masonry blocks to concrete columns every two block courses (40 cm vertical spacing), with reinforcement mesh at intersections.',
        tolerance: 'No unanchored masonry walls permitted.',
        commonDefects: ['Vertical separation cracks', 'Missing galvanized ties', 'Substandard mortar joints'],
        riskLevel: 'medium',
      },
    ],
  },
  {
    code: 'SBC 303',
    nameAr: 'كود التربة والأساسات والجدران الاستنادية',
    nameEn: 'Soil & Foundations Code',
    icon: 'Compass',
    description: 'Soil bearing capacity verification, excavation safety, compaction standards, and groundwater dewatering requirements.',
    primaryClauses: [
      {
        number: 'Clause 4.1.2',
        title: 'Soil Compaction & Bearing Capacity Verification',
        requirement: 'Field compaction for structural fill layers beneath footings and ground slabs must reach minimum 95% Modified Proctor Density confirmed via Sand Cone testing.',
        tolerance: 'Excavation and founding grade tolerance: ±25 mm.',
        commonDefects: ['Differential settlement', 'Insufficient subgrade compaction', 'Untreated groundwater in excavations'],
        riskLevel: 'critical',
      },
    ],
  },
  {
    code: 'SBC 1101',
    nameAr: 'كود المباني السكنية العامة',
    nameEn: 'Residential Building Code',
    icon: 'Home',
    description: 'Comprehensive guidelines for residential buildings and villas, ensuring structural integrity, illumination, ventilation, and finish quality.',
    primaryClauses: [
      {
        number: 'Clause 3.1.5',
        title: 'Habitable Room & Corridor Clear Ceiling Heights',
        requirement: 'Clear ceiling height must not be less than 2.70 m in habitable rooms and 2.30 m in corridors and bathrooms following false ceiling installations.',
        tolerance: 'Allowable tolerance: ±20 mm.',
        commonDefects: ['Dropped gypsum ceiling below statutory height', 'HVAC ducts infringing on clear headrooms'],
        riskLevel: 'minor',
      },
    ],
  },
  {
    code: 'SBC 401',
    nameAr: 'كود الطرق والأرصفة الحضرية ومواصفات الأمانات',
    nameEn: 'Saudi Road & Pavements Code (SBC 401)',
    icon: 'Milestone',
    description: 'Engineering standards for road pavement layers, precast concrete kerbstones, concrete haunching, joints, smoothness, and drainage slopes.',
    primaryClauses: [
      {
        number: 'Clause 401.3.1',
        title: 'Pavement Structural Layers Classification & Materials',
        requirement: 'Pavement structure comprises: Subgrade, Aggregate Subbase (CBR >= 60%, 98-100% compaction), Aggregate Base Course (CBR >= 80-100%, 100% compaction), Prime Coat MC-70, Binder Course, and Wearing Surface Course.',
        tolerance: 'Field dry compaction >= 98% for subbase and 100% for base course (AASHTO T-180).',
        commonDefects: ['Compaction below statutory 100%', 'Uncrushed or non-compliant aggregate gradations', 'Missing MC-70 prime coat'],
        riskLevel: 'critical',
      },
      {
        number: 'Clause 401.4.2',
        title: 'Pavement Layer Thickness by Road Classification & Traffic Load',
        requirement: 'Strict adherence to design thicknesses: Local streets (15 cm subbase + 15 cm base + 5 cm binder + 4 cm surface), Collector (20 cm subbase + 15-20 cm base + 6 cm binder + 5 cm surface), Arterial (25-30 cm subbase + 20 cm base + 7-8 cm binder + 5 cm surface). Sidewalks: 6 cm interlock on 3-5 cm bedding sand + 10-15 cm subbase.',
        tolerance: 'Layer thickness tolerance: -5 mm maximum, total section deficit <= 5%.',
        commonDefects: ['Surface asphalt thickness below 4-5 cm', 'Sidewalk settlement due to loose bedding sand', 'Insufficient binder thickness'],
        riskLevel: 'critical',
      },
      {
        number: 'Clause 401.5.3',
        title: 'Pavement Smoothness, Surface Levels & Slopes Benchmark',
        requirement: '3-meter straightedge test: Max deviation 3 mm for surface course, 6 mm for binder, 8 mm for base course. Cross slope (camber) 1.5% - 2.5% for roads, 1.5% - 2.0% for sidewalks towards road, longitudinal gutter slope min 0.5% to prevent ponding.',
        tolerance: 'Final finished grade: ±6 mm with flush alignment to manholes and catch basins.',
        commonDefects: ['Stormwater ponding along curb line', 'Straightedge surface irregularities > 6 mm', 'Recessed or elevated manhole covers'],
        riskLevel: 'critical',
      },
      {
        number: 'Clause 401.6.4',
        title: 'Concrete Kerbstones, Bedding & Concrete Haunching Backing',
        requirement: 'Precast kerbstones must be min C30 (30 MPa, water absorption < 6%). Installed on C20 concrete bedding (10-15 cm) with mandatory triangular concrete haunching backing at 45° up to 2/3 curb height to resist wheel impact and lateral thrust. Exposed curb face 12-15 cm.',
        tolerance: 'Kerb line horizontal straightness tolerance: ±3 mm per 3 meters length.',
        commonDefects: ['Missing concrete haunching causing curb overturning', 'Wavy or displaced kerb alignment', 'Irregular curb face exposure'],
        riskLevel: 'critical',
      },
      {
        number: 'Clause 401.7.5',
        title: 'Expansion, Contraction & Construction Joints in Kerbs & Sidewalks',
        requirement: 'Expansion joints every 10 to 15 meters along kerb lines with 10-15 mm resilient filler board and sealant. Contraction joints every 3-5 meters. Joints between kerb blocks grouted with 1:3 cement mortar (5-10 mm width) with neat chamfers.',
        tolerance: 'Expansion joint width: 10-15 mm, mortar joint: 5-10 mm.',
        commonDefects: ['Missing expansion joints leading to thermal spalling', 'Ungrouted or uneven kerb joints', 'Substandard joint sealant'],
        riskLevel: 'medium',
      },
    ],
  },
];

export const SBC_CHAPTERS: SBCCodeChapter[] = SBC_CHAPTERS_AR;

export function getSBCChapters(language: 'ar' | 'en'): SBCCodeChapter[] {
  return language === 'en' ? SBC_CHAPTERS_EN : SBC_CHAPTERS_AR;
}

/**
 * Comprehensive Master Registry of Full SBC Clauses with Official Legal Text,
 * Statutory Status (Mandatory vs. Recommendation), Grounding Highlights, and Tolerances.
 */
export const SBC_MASTER_CLAUSES: Record<string, SBCFullClause> = {
  // Concrete Cover - SBC 304 Clause 20.6.1.3
  '20.6.1.3': {
    code: 'SBC 304',
    codeNameAr: 'كود المنشآت الخرسانية المسلحة',
    codeNameEn: 'Saudi Concrete Structures Code',
    chapter: 'الباب 20 - متطلبات المتانة والغطاء الخرساني',
    clauseNumber: 'بند 20.6.1.3',
    clauseTitleAr: 'الحد الأدنى للغطاء الخرساني الواقي لحديد التسليح (Specified Concrete Cover)',
    clauseTitleEn: 'Specified Concrete Cover for Reinforcement Protection',
    isMandatory: true,
    applicableElements: ['columns', 'footings', 'beams', 'slabs', 'shear_walls', 'tie_beams', 'water_tanks'],
    category: 'الخرسانة والتسليح',
    officialTextAr: `يجب توفير الحد الأدنى من الغطاء الخرساني المحدد لحديد التسليح غير مسبق الإجهاد وفقاً للجدول 20.6.1.3 من كود البناء السعودي SBC 304:
1. الخرسانة المصبوبة في الموقع والملامسة للتربة بشكل دائم: لا يقل عن 75 ملم.
2. الخرسانة المعرضة للطقس أو الملامسة للتربة بعد فك الشدات: 50 ملم للأسياخ بقطر أكبر من 16 ملم، و40 ملم للأسياخ بقطر 16 ملم فما دون.
3. الخرسانة غير المعرضة للطقس أو غير الملامسة للتربة:
   - الكمرات والأعمدة: لا يقل عن 40 ملم للتسليح الرئيسي والكانات والروابط.
   - البلاطات والجدران الإنشائية والأعصاب: لا يقل عن 20 ملم.
يجب الحفاظ على موضع حديد التسليح وتأمين الغطاء باستخدام مباعدات خرسانية أو بلاستيكية معتمدة بمسافات لا تزيد عن 80-100 سم في الاتجاهين.`,
    officialTextEn: `Specified concrete cover for non-prestressed reinforcement shall not be less than the values given in Table 20.6.1.3:
1. Concrete cast against and permanently in contact with earth: 75 mm minimum.
2. Concrete exposed to weather or in contact with ground: 50 mm for rebar > 16 mm, 40 mm for rebar <= 16 mm.
3. Concrete not exposed to weather or earth: 40 mm for beams and columns; 20 mm for slabs and walls.
Positioning must be rigidly maintained using approved spacers spaced at max 80-100 cm.`,
    highlightedKeyTextAr: '«لا يقل عن 75 ملم للملامس للتربة، و40 ملم للأعمدة والكمرات، و20 ملم للبلاطات، مع إلزامية استخدام مباعدات معتمدة»',
    tolerancesAr: 'التفاوت المسموح في سمك الغطاء: -5 ملم للسمك ≤ 200 ملم، و-10 ملم للسمك > 200 ملم. ولا يُسمح بخفض الغطاء إلى أقل من ثلثي القيمة التصميمية.',
    tolerancesEn: 'Cover tolerance: -5 mm for d <= 200 mm, -10 mm for d > 200 mm.',
    commonViolations: [
      'ملامسة أسياخ التسليح للشدة الخشبية مباشرة أو انعدام الغطاء السفلي.',
      'استخدام كسر طوب أحمر أو خشب بدلاً من البسكوت الخرساني/البلاستيكي المعتمد.',
      'تباعد مفرط بين قطع البسكوت يتجاوز 1.2 متر مما يسبب ترخيم شبكة التسليح.',
    ],
    rectificationGuidance: 'رفع شبكة التسليح وتثبيت مباعدات بسكوت معتمدة بسماكة 40-50 ملم بتباعد لا يتجاوز 80 سم والتأكد من استقامة خلوص القالب قبل صب الخرسانة.',
  },

  // Ties Spacing & Confinement - SBC 304 Clause 25.7.2
  '25.7.2': {
    code: 'SBC 304',
    codeNameAr: 'كود المنشآت الخرسانية المسلحة',
    codeNameEn: 'Saudi Concrete Structures Code',
    chapter: 'الباب 25 - تفاصيل التسليح والكانات',
    clauseNumber: 'بند 25.7.2',
    clauseTitleAr: 'تفاصيل وترتيب وتباعد كانات وروابط الأعمدة (Column Ties & Confinement)',
    clauseTitleEn: 'Transverse Reinforcement Details & Confinement Ties in Columns',
    isMandatory: true,
    applicableElements: ['columns', 'beams', 'shear_walls', 'tie_beams'],
    category: 'الخرسانة والتسليح',
    officialTextAr: `يجب أن تفي الكانات العرضية للأعمدة بما يلي:
1. يجب ألا يتجاوز التباعد الرأسي بين الكانات في وسط العمود أصغر القيم التالية: 16 ضعف قطر السيخ الطولي الأصغر، أو 48 ضعف قطر الكانة، أو البعد الأصغر لقطاع العمود.
2. التكثيف الإلزامي (Confinement Zones): يجب تكثيف الكانات بمسافات لا تزيد عن 100 ملم (أو 10 سم) في منطقة المفاصل اللدنة عند قمة وقاع العمود بطول لا يقل عن البعد الأكبر للعمود أو سدس الارتفاع الصافي أو 500 ملم.
3. قفل الكانة: يجب أن يكون القفل بزاوية 135 درجة مع امتداد لا يقل عن 6 أضعاف قطر الكانة (أو 75 ملم كحد أدنى)، مع تبادل مواقع الأقفال طولياً.`,
    officialTextEn: `Vertical spacing of ties shall not exceed the least of: 16 longitudinal bar diameters, 48 tie diameters, or least dimension of the column member.
Confinement ties spaced at <= 100 mm are mandatory at top and bottom hinge regions (>= 500 mm or column depth).
Tie hooks must be 135 degrees with >= 6 bar diameters extension (75 mm min) and staggered along column height.`,
    highlightedKeyTextAr: '«التكثيف الإلزامي بتباعد لا يتجاوز 10 سم عند قمة وقاع العمود وقفل 135 درجة متبادل»',
    tolerancesAr: 'التفاوت المسموح في موضع الكانة: ±12 ملم، والتفاوت في العدد الإجمالي للكانات: 0% (يمنع إنقاص أي كانة).',
    tolerancesEn: 'Tie spacing tolerance: ±12 mm. Total tie count reduction: 0% allowed.',
    commonViolations: [
      'إهمال تكثيف الكانات في أول وآخر 50 سم من العمود.',
      'تنفيذ أقفال الكانات بزاوية 90 درجة بدلاً من 135 درجة مما يسبب تفكك العمود عند الزلازل.',
      'وضع كافة أقفال الكانات في زاوية واحدة دون تبادل (Lack of Staggering).',
    ],
    rectificationGuidance: 'إعادة توزيع الكانات وإضافة كانات تكثيف بالعدد والمسافات المحددة بالمخططات المعتمدة، وثني الأقفال بزاوية 135 درجة وتبادلها.',
  },

  // Form Cleanliness & Prep - SBC 304 Clause 26.5.2
  '26.5.2': {
    code: 'SBC 304',
    codeNameAr: 'كود المنشآت الخرسانية المسلحة',
    codeNameEn: 'Saudi Concrete Structures Code',
    chapter: 'الباب 26 - فحص وإعداد قوالب الصب والموقع',
    clauseNumber: 'بند 26.5.2',
    clauseTitleAr: 'تجهيز ونظافة قوالب الصب وإزالة الشوائب (Formwork Preparation & Cleanliness)',
    clauseTitleEn: 'Formwork Preparation, Cleanliness & Debris Removal Before Pouring',
    isMandatory: true,
    applicableElements: ['columns', 'footings', 'beams', 'slabs', 'shear_walls', 'water_tanks'],
    category: 'إعداد الموقع والصب',
    officialTextAr: `قبل البدء في صب الخرسانة:
1. يجب إزالة كافة الشوائب وبقايا الأخشاب، ونشارة الخشب، وقصاصات أسلاك التربيط، والأتربة، والمياه الراكدة من داخل القوالب وفوق حديد التسليح تماماً.
2. يجب فتح فتحات نظافة مؤقتة (Cleanouts) عند كعوب الأعمدة وقيعان الكمرات والجدران العالية التي يصعب الوصول إليها لنفخ وتنظيف القاع بالهواء المضغوط أو الغسيل بالماء.
3. يجب أن تكون القوالب محكمة الإغلاق ومدهونة بزيت قوالب غير ملوث لحديد التسليح لمنع تسرب اللباني الأسمنتي.`,
    officialTextEn: `Before placing concrete:
All debris, sawdust, tie-wire clippings, soil, and standing water must be completely cleared from within the forms and reinforcement surfaces.
Temporary cleanout openings must be provided at the base of tall forms (columns/walls).`,
    highlightedKeyTextAr: '«إزالة كافة الشوائب ونشارة الخشب وقصاصات أسلاك التربيط واستخدام ضواغط الهواء وفتحات النظافة»',
    tolerancesAr: 'مرفوض قطعياً وجود أي عوالق أو مخلفات خشبية أو ترابية في قاع القالب.',
    tolerancesEn: 'Zero tolerance for organic or loose debris inside formwork prior to concrete placement.',
    commonViolations: [
      'تراكم نشارة الخشب وأسلاك الربط في قاع العمود أو كمر السقف.',
      'عدم فتح فتحات نظافة عند أسفل الأعمدة قبل إغلاق القوالب.',
      'تلوث أسياخ التسليح بزيوت الشدات أو بقع الخرسانة القديمة المتصلبة.',
    ],
    rectificationGuidance: 'فتح فتحة نظافة في كعب القالب ونفخ القاع بكمبروسر هواء عالي الضغط، وإزالة كافة المخلفات يدوياً ثم إحكام إغلاق الفتحة وتدعيمها.',
  },

  // Honeycombing & Voids - SBC 304 Clause 26.5.3
  '26.5.3': {
    code: 'SBC 304',
    codeNameAr: 'كود المنشآت الخرسانية المسلحة',
    codeNameEn: 'Saudi Concrete Structures Code',
    chapter: 'الباب 26 - جودة ودمك وإصلاح الخرسانة',
    clauseNumber: 'بند 26.5.3',
    clauseTitleAr: 'معالجة التعشيش والفجوات الخرسانية (Honeycombing & Void Rectification)',
    clauseTitleEn: 'Concrete Segregation, Honeycombing & Void Repair Requirements',
    isMandatory: true,
    applicableElements: ['columns', 'footings', 'beams', 'slabs', 'shear_walls', 'water_tanks'],
    category: 'الخرسانة والتسليح',
    officialTextAr: `1. يحظر صب الخرسانة بارتفاع سقوط حر يتجاوز 1.5 متر لتجنب الانفصال الحبيبي، ويجب استخدام الهزازات الميكانيكية بطريقة الغرز الرأسي بمسافات منتظمة دون لمس حديد التسليح أو الشدات بشكل مباشر.
2. في حال رصد تعشيش بعد فك الشدات: يجب إخطار المهندس المراقب فوراً وتصنيف التعشيش (سطحي أم إنشائي عميق).
3. طريقة المعالجة: إزالة الأجزاء الضعيفة والمفككة ميكانيكياً حتى الوصول إلى الخرسانة الصلبة السليمة، وتنظيف حديد التسليح، ودهان طبقة رابطة إيبوكسية (Bonding Agent)، والملء بمونة بوليمرية غير منكمشة عالية المقاومة (Non-shrink Repair Grout).`,
    officialTextEn: `Concrete free-fall discharge shall not exceed 1.5 m. Mechanical internal vibrators must be used properly.
If honeycombing is detected, sound concrete must be reached, rebar cleaned, bonding agent applied, and patched with high-strength non-shrink polymer mortar under supervising inspector verification.`,
    highlightedKeyTextAr: '«حظر السقوط الحر > 1.5م، وإلزامية إزالة الأجزاء المفككة والترميم بجروت بوليمري غير منكمش معتمد»',
    tolerancesAr: 'التعشيش النافذ الذي يكشف أكثر من 20% من حديد التسليح الرئيسي يتطلب تقريراً وتقييماً إنشائياً واعتماداً من المهندس المراقب وفق كود SBC 304.',
    tolerancesEn: 'Through-voids exposing primary rebar require formal engineering retrofitting submittal.',
    commonViolations: [
      'تغطية التعشيش بمونة أسمنتية عادية (تلييس سطحي) لإخفاء العيب دون معالجة هندسية.',
      'هز حديد التسليح بالهزاز الميكانيكي مما يسبب فك التماسك بين الخرسانة والحديد.',
      'صب خرسانة جافة دون ملدنات أو بخلطة رديئة تؤدي لانسداد الفراغات بين الكانات.',
    ],
    rectificationGuidance: 'تنقير وتفريغ منطقة التعشيش حتى الخرسانة الصامتة، وتنظيف الحديد بفرشاة سلكية، ودهان رابط إيبوكسي ثم ملء الفراغ بجروت إسمنتي غير منكمش (SikaGrout / MasterFlow).',
  },

  // Lap Splices & Development Length - SBC 304 Clause 25.4 / 25.5
  '25.4.2': {
    code: 'SBC 304',
    codeNameAr: 'كود المنشآت الخرسانية المسلحة',
    codeNameEn: 'Saudi Concrete Structures Code',
    chapter: 'الباب 25 - تفاصيل التسليح والوصلات',
    clauseNumber: 'بند 25.4.2',
    clauseTitleAr: 'أطوال التراكب والوصلات لحديد التسليح (Lap Splice & Development Length)',
    clauseTitleEn: 'Development Length and Lap Splice Length for Rebar',
    isMandatory: true,
    applicableElements: ['columns', 'footings', 'beams', 'slabs', 'shear_walls', 'tie_beams'],
    category: 'الخرسانة والتسليح',
    officialTextAr: `1. يجب ألا يقل طول تراكب أسياخ التسليح بالشد عن طول التماسك المحسوب (Development Length) وبما لا يقل عن 50 إلى 60 ضعف قطر السيخ الأكبر ($L_d \\ge 50-60\\Phi$) أو 300 ملم كحد أدنى مطلق.
2. تبادل الوصلات (Staggered Splices): يمنع وصل أكثر من 50% من أسياخ التسليح في مقطع واحد عالي الإجهاد.
3. يحظر عمل وصلات التراكب في مناطق أقصى عزوم انحناء (مثل منتصف بحور الكمرات السفلية أو مناطق التقاء الأعمدة بالكمرات) ما لم يوافق المهندس المراقب كتابياً وفق الاشتراطات الهندسية.`,
    officialTextEn: `Tension lap splice length shall not be less than the calculated development length (typically 50-60 bar diameters or 300 mm minimum).
Lap splices must be staggered; no more than 50% of bars spliced in a single critical tension section.`,
    highlightedKeyTextAr: '«طول التراكب لا يقل عن 50-60 ضعف القطر وتبادل أماكن الوصلات وتجنب الوصل في مناطق أقصى إجهاد»',
    tolerancesAr: 'التفاوت المسموح في طول التراكب: -25 ملم كحد أقصى شريطة ألا يقل عن القيمة النظامية الصافية.',
    tolerancesEn: 'Lap length tolerance: -25 mm max.',
    commonViolations: [
      'قصر أطوال إشارات الأعمدة (أقل من 40 ضعف القطر).',
      'وصل 100% من أسياخ التسليح في نفس المنسوب دون تبادل.',
      'عدم إحكام تربيط الوصلات بأسلاك الربط المزدوجة.',
    ],
    rectificationGuidance: 'استكمال طول الوصلة باللحام المعتمد أو الوصلات الميكانيكية (Rebar Couplers) بعد اعتماد المهندس المراقب.',
  },

  // Crack Widths - SBC 304 Clause 24.2.3
  '24.2.3': {
    code: 'SBC 304',
    codeNameAr: 'كود المنشآت الخرسانية المسلحة',
    codeNameEn: 'Saudi Concrete Structures Code',
    chapter: 'الباب 24 - متطلبات الخدمية والتشغيل',
    clauseNumber: 'بند 24.2.3',
    clauseTitleAr: 'الحدود القصوى لاتساع الشروخ الخرسانية (Crack Width Limits)',
    clauseTitleEn: 'Maximum Permissible Crack Widths for Durability',
    isMandatory: true,
    applicableElements: ['columns', 'beams', 'slabs', 'water_tanks', 'shear_walls'],
    category: 'الخرسانة والتسليح',
    officialTextAr: `لضمان متانة المنشأ ومنع تآكل حديد التسليح، يجب ألا يتجاوز اتساع الشروخ الخرسانية السطحية:
- 0.3 ملم في البيئات الداخلية الجافة أو الرطوبة المعتدلة.
- 0.2 ملم في البيئات الخارجية الرطبة أو المعرضة للأملاح والكبريتات.
- 0.1 ملم في المنشآت المائية والخزانات الأرضية (Water-retaining structures - SBC 304 / ACI 350).
الشروخ الإنشائية المائلة (Shear Cracks) مرفوضة قطعياً وتتطلب مراجعة استشارية فورية.`,
    officialTextEn: 'Maximum crack width: 0.3 mm for dry interior, 0.2 mm for exterior/moist, 0.1 mm for water retaining structures.',
    highlightedKeyTextAr: '«أقصى اتساع مسموح 0.3 ملم للبيئة الجافة و0.1 ملم للخزانات، ورفض الشروخ المائلة الإنشائية»',
    tolerancesAr: 'شروخ الانكماش غير الإنشائية التي يقل اتساعها عن 0.1 ملم مقبولة بعد المعالجة المائية.',
    tolerancesEn: 'Non-structural shrinkage micro-cracks < 0.1 mm acceptable after proper curing.',
    commonViolations: [
      'شروخ انكماش لدنة ناتجة عن إهمال المعالجة بالرش المائي فور التصلد الابتدائي.',
      'شروخ قص مائلة بزاوية 45 درجة عند مساند الكمرات.',
    ],
    rectificationGuidance: 'حقن الشروخ الإنشائية بمواد إيبوكسية ذات لزوجة منخفضة (Low-viscosity Epoxy Injection)، ودهان الشروخ الشعرية بمواد بلورية مانعة للنفاذية.',
  },

  // Fire Safety & Emergency Egress - SBC 801 Clause 1017.1
  '1017.1': {
    code: 'SBC 801',
    codeNameAr: 'كود الحماية والسلامة من الحرائق',
    codeNameEn: 'Saudi Fire Protection Code',
    chapter: 'الباب 10 - مسالك وسبل الهروب والطوارئ',
    clauseNumber: 'بند 1017.1',
    clauseTitleAr: 'أقصى مسافة انتقال لمخارج الطوارئ (Exit Travel Distance)',
    clauseTitleEn: 'Maximum Travel Distance to Emergency Exits',
    isMandatory: true,
    applicableElements: ['general', 'finishing_insulation'],
    category: 'السلامة والحرائق',
    officialTextAr: `يجب ألا تتجاوز مسافة الانتقال من أي نقطة في المبنى إلى أقرب مخرج طوارئ مؤدي إلى مكان آمن 60 متراً للمباني غير المزودة بنظام رشاشات مياه تلقائي، أو 75 متراً للمباني المزودة بنظام إطفاء تلقائي معتمد وفق SBC 801.
يجب أن تكون الممرات مضاءة ومزودة بإنارة طوارئ ولوحات إرشادية مضيئة ومتحررة من أي عوائق.`,
    officialTextEn: 'Travel distance shall not exceed 60 m in non-sprinklered buildings and 75 m in sprinklered buildings.',
    highlightedKeyTextAr: '«أقصى مسافة انتقال 60م بدون رشاشات أو 75م بوجود رشاشات مع لوحات إرشادية مضيئة»',
    tolerancesAr: 'لا يسمح بأي تجاوز لمسافات الهروب الآمن المحددة.',
    tolerancesEn: 'Zero tolerance for exceeding travel distances.',
    commonViolations: [
      'وجود عوائق ومخلفات بناء في ممرات الهروب والسلالم.',
      'إغلاق أبواب الطوارئ بأقفال عادية بدلاً من مقابض الذعر (Panic Hardware).',
    ],
    rectificationGuidance: 'إخلاء الممرات فوراً وإعادة توزيع مسارات الهروب وتركيب لوحات إرشادية مضيئة متصلة بمصدر طاقة طوارئ.',
  },

  // MEP Penetrations & Conduits - SBC 501 / 701
  '501.4.1': {
    code: 'SBC 501 / 701',
    codeNameAr: 'كود التمديدات الميكانيكية والصحية والكهربائية',
    codeNameEn: 'Saudi Mechanical & Plumbing Code',
    chapter: 'فصل التمديدات المدمجة بالخرسانة والفتحات',
    clauseNumber: 'بند 501.4.1',
    clauseTitleAr: 'تباعد المواسير الكهربائية وتمديدات MEP داخل الخرسانة',
    clauseTitleEn: 'Spacing of Embedded Electrical & Plumbing Conduits in Slabs/Beams',
    isMandatory: true,
    applicableElements: ['mep_sleeves', 'slabs', 'beams', 'columns', 'water_tanks'],
    category: 'الكهروميكانيكا والتمديدات',
    officialTextAr: `1. يحظر تجميع المواسير الكهربائية أو الصحية في حزم متلاصقة (Bundles) داخل الخرسانة؛ يجب ترك مسافة فاصلة لا تقل عن 3 أضعاف قطر الماسورة أو 50 ملم بين كل ماسورة وأخرى لضمان تدفق الخرسانة والركام ومنع حدوث شروخ طولية وتعشيش.
2. لا يجوز تمرير المواسير عبر الأعمدة أو الكمرات في مناطق الإجهادات العالية إلا باستخدام جلب تمرير معتمدة (Sleeves) ومدروسة إنشائياً.
3. في الخزانات والأقبية، يجب تركيب فواصل منع تسرب المياه (Waterstop) حول كافة اختراقات التمديدات.`,
    officialTextEn: 'Embedded conduits must not be bundled. Maintain at least 50 mm or 3 conduit diameters clearance between conduits. Approved sleeves and waterstops required.',
    highlightedKeyTextAr: '«منع حزم المواسير داخل الخرسانة، وترك مسافة فاصلة 50 ملم على الأقل واستخدام الجلب المعتمدة»',
    tolerancesAr: 'يمنع أن تتجاوز المساحة الإجمالية للمواسير المدمجة 4% من مساحة المقطع الخرساني.',
    tolerancesEn: 'Total embedded conduit area shall not exceed 4% of structural cross section.',
    commonViolations: [
      'تجميع 4-8 مواسير كهربائية ملاصقة لبعضها في بلاطة السقف مسببة شرخاً نافذاً وضعفاً في الصب.',
      'تكسير الكمرات الإنشائية لتمرير مواسير الصرف بعد الصب بدلاً من وضع Sleeves مسبقاً.',
    ],
    rectificationGuidance: 'إعادة فصل المواسير بتباعد لا يقل عن 5 سم ووضع شبك تسليح إضافي فوق وتحت مسار المواسير وتثبيتها بإحكام.',
  },

  // Compaction & Excavation - SBC 303 Clause 4.1.2
  '303.4.1.2': {
    code: 'SBC 303',
    codeNameAr: 'كود التربة والأساسات والجدران الاستنادية',
    codeNameEn: 'Saudi Soil and Foundations Code',
    chapter: 'الباب 4 - أعمال الحفر والردم والدمك',
    clauseNumber: 'بند 4.1.2',
    clauseTitleAr: 'دمك التربة وطبقات الإحلال تحت الأساسات (Soil Compaction Standards)',
    clauseTitleEn: 'Soil Compaction & Compaction Ratio for Structural Subgrade',
    isMandatory: true,
    applicableElements: ['footings', 'excavation_shoring', 'tie_beams'],
    category: 'التربة والأساسات',
    officialTextAr: `1. يجب ألا تقل نسبة الدمك الحقلي لطبقات الإحلال والردم تحت القواعد الخرسانية والأرضيات عن 95% من أقصى كثافة جافة محددة مخبرياً وفق اختبار بروكتور المعدل (Modified Proctor - ASTM D1557).
2. يجب ردم التربة على طبقات لا تتجاوز سماكة الطبقة الواحدة 25-30 سم بعد الدمك مع ضبط نسبة الرطوبة المثلى ($OMC \\pm 2\\%$).
3. يجب إجراء اختبار الكثافة الحقلية (Sand Cone / Nuclear Gauge) بمعدل نقطة فحص لكل 200-300 م² من كل طبقة واعتمادها من مختبر التربة المعتمد.`,
    officialTextEn: 'Field compaction under footings must achieve >= 95% Modified Proctor Density in lifts not exceeding 25-30 cm.',
    highlightedKeyTextAr: '«نسبة دمك لا تقل عن 95% من بروكتور المعدل وعلى طبقات لا تتجاوز 30 سم»',
    tolerancesAr: 'تفاوت منسوب الحفر والتأسيس لا يتجاوز ±25 ملم.',
    tolerancesEn: 'Subgrade level tolerance: ±25 mm.',
    commonViolations: [
      'ردم الحفر بطبقات سميكة (50-100 سم) دون دمك كافٍ مما يسبب هبوطاً مستقبلياً.',
      'التأسيس على تربة طينية غير معالجة أو دون طبقة نظافة خرسانية (Blinding).',
    ],
    rectificationGuidance: 'إزالة الطبقات غير المدموكة وإعادة الردم بمواد إحلال معتمدة (A-1-a / Base Coarse) ورش المياه والدمك بالرصاصات الثقيلة حتى تحقيق 95%.',
  },

  // Clear Bar Spacing - SBC 304 Clause 25.2.1
  '25.2.1': {
    code: 'SBC 304',
    codeNameAr: 'كود المنشآت الخرسانية المسلحة',
    codeNameEn: 'Saudi Concrete Structures Code',
    chapter: 'الباب 25 - تفاصيل التسليح والمسافات الصافية',
    clauseNumber: 'بند 25.2.1',
    clauseTitleAr: 'الحد الأدنى للمسافات الصافية بين أسياخ التسليح (Clear Spacing Between Bars)',
    clauseTitleEn: 'Minimum Clear Spacing Between Parallel Reinforcing Bars',
    isMandatory: true,
    applicableElements: ['columns', 'beams', 'slabs', 'footings', 'shear_walls'],
    category: 'الخرسانة والتسليح',
    officialTextAr: `يجب ألا تقل المسافة الصافية الأفقية بين الأسياخ المتوازية في الطبقة الواحدة عن:
1. قطر السيخ الأكبر ($d_b$).
2. 25 ملم كحد أدنى مطلق.
3. 1.33 ضعف المقاس الاسمي الأقصى للركام الخشن ($1.33 d_{agg}$) لضمان سهولة انسياب وتغلغل الخرسانة حول الأسياخ بدون احتجاز للركام أو حدوث تعشيش.`,
    officialTextEn: 'Clear spacing between parallel bars shall not be less than bar diameter, 25 mm, or 1.33 max aggregate size.',
    highlightedKeyTextAr: '«المسافة الصافية لا تقل عن قطر السيخ أو 25 ملم أو 1.33 مقاس الركام لمنع التعشيش»',
    tolerancesAr: 'التفاوت المسموح في موضع السيخ: ±10 ملم مع الحفاظ على الغطاء الخرساني.',
    tolerancesEn: 'Bar positioning tolerance: ±10 mm.',
    commonViolations: ['تلاصق أسياخ التسليح دون مسافة لمرور الركام', 'تكثيف الأسياخ عند مناطق التقاء الكمرات والأعمدة لدرجة تمنع دخول الهزاز'],
    rectificationGuidance: 'إعادة ضبط تباعد الأسياخ وتوزيعها في طبقتين (Bundled bars or Two Layers) مع استخدام مباعدات فواصل حديدية (Separators).',
  },

  // Form Removal & Curing - SBC 304 Clause 26.11
  '26.11': {
    code: 'SBC 304',
    codeNameAr: 'كود المنشآت الخرسانية المسلحة',
    codeNameEn: 'Saudi Concrete Structures Code',
    chapter: 'الباب 26 - فك الشدات الخشبية ومعالجة الخرسانة',
    clauseNumber: 'بند 26.11',
    clauseTitleAr: 'المدد الدنيا لفك القوالب والشدات والمعالجة المائية (Form Removal & Curing)',
    clauseTitleEn: 'Minimum Form Removal Periods and Mandatory Moist Curing',
    isMandatory: true,
    applicableElements: ['slabs', 'beams', 'columns', 'footings'],
    category: 'إعداد الموقع والصب',
    officialTextAr: `1. مدة فك الشدات: لا يجوز فك الشدات الرأسية للأعمدة والجدران وجوانب الكمرات قبل مرور 48 ساعة من انتهاء الصب. وللكمرات والأسقف الحاملة لا تقل المدة عن (ضعف البحر بالمتر + 2) يوماً وبما لا يقل عن 7 أيام للإسمنت البورتلاندي العادي.
2. المعالجة المائية (Moist Curing): يجب البدء في معالجة كافة العناصر الخرسانية بالرش المائي المستمر أو التغطية بالخيش الرطب أو لفائف البولي إيثيلين فور تصلد السطح ولمدة لا تقل عن 7 أيام متواصلة في الصباح الباكر وقبل الغروب.`,
    officialTextEn: 'Vertical forms min 48 hrs. Horizontal forms min (2L + 2) days (min 7 days). Moist curing mandatory for at least 7 continuous days.',
    highlightedKeyTextAr: '«فك الشدات الرأسية بعد 48 ساعة والأفقية 7 أيام كحد أدنى مع معالجة مائية 7 أيام متواصلة»',
    tolerancesAr: 'يحظر فك الشدات الحاملة قبل تحقيق الخرسانة 70% على الأقل من مقاومة الكسر التصميمية.',
    tolerancesEn: 'Zero tolerance for premature form stripping before 70% f\'c strength is verified.',
    commonViolations: ['فك شدات الأعمدة والأسقف مبكراً قبل المدة النظامية', 'إهمال المعالجة المائية تحت حرارة الشمس مما يسبب شروخ انكماش لدنة'],
    rectificationGuidance: 'إعادة تثبيت الدعامات الهيدروليكية فوراً وتغطية الخرسانة بالخيش الرطب ورشها ثلاث مرات يومياً وتوثيق سجل المعالجة.',
  },

  // Hot Weather Concreting - SBC 302 Clause 5.3
  '302.5.3': {
    code: 'SBC 302',
    codeNameAr: 'كود اختبارات ومواد الخرسانة الجاهزة',
    codeNameEn: 'Saudi Concrete Materials & Testing Code',
    chapter: 'الباب 5 - خلط ونقل وصب الخرسانة في الأجواء الحارة',
    clauseNumber: 'بند 5.3',
    clauseTitleAr: 'اشتراطات ودرجة حرارة صب الخرسانة في الأجواء الحارة (Hot Weather Concreting)',
    clauseTitleEn: 'Concrete Temperature Limits and Hot Weather Precautions',
    isMandatory: true,
    applicableElements: ['columns', 'beams', 'slabs', 'footings'],
    category: 'إعداد الموقع والصب',
    officialTextAr: `1. أقصى درجة حرارة للخرسانة: يجب ألا تتجاوز درجة حرارة الخرسانة الطازجة عند وصولها وتفريغها بالموقع 32 درجة مئوية (90°F) طبقاً للمواصفة القياسية السعودية SASO وكود SBC 302.
2. استخدام الثلج والملدنات: يلزم استبدال جزء من مياه الخلط برقائق الثلج المجروش وتظليل صوامع الركام واستخدام ملدنات إبطاء الشك (Retarders).
3. حظر إضافة الماء بالموقع (Retempering): يحظر قطعياً على سائق الخلاطة أو المقاول إضافة أي ماء بالموقع لزيادة قابلية التشغيل، وتُرفض الشاحنة فوراً في حال المخالفة.`,
    officialTextEn: 'Maximum fresh concrete delivery temperature: 32°C. Use crushed ice and retarders. Zero site water addition (retempering) allowed.',
    highlightedKeyTextAr: '«درجة حرارة الخرسانة لا تتجاوز 32° مئوية ومنع إضافة أي ماء بالموقع قطعياً»',
    tolerancesAr: 'الحد الأقصى لدرجة الحرارة 32°م والزمن الأقصى بين الخلط والتفريغ 90 دقيقة.',
    tolerancesEn: 'Max temperature: 32°C. Max delivery time: 90 minutes.',
    commonViolations: ['صب خرسانة بدرجة حرارة تفوق 35°م', 'إضافة مياه إضافية لخرسانة جافة بالموقع مما يدمر مقاومة الضغط'],
    rectificationGuidance: 'قياس حرارة كل خلاطة بميزان حرارة معاير ورفض أي شاحنة تتجاوز 32°م أو مضى على خلطها أكثر من 90 دقيقة.',
  },

  // Slump Test - SBC 302 Clause 6.1
  '302.6.1': {
    code: 'SBC 302',
    codeNameAr: 'كود اختبارات ومواد الخرسانة الجاهزة',
    codeNameEn: 'Saudi Concrete Materials & Testing Code',
    chapter: 'الباب 6 - الفحوصات الميدانية للخرسانة الطازجة',
    clauseNumber: 'بند 6.1',
    clauseTitleAr: 'اختبار قوام وهبوط الخرسانة الطازجة (Slump Test - ASTM C143)',
    clauseTitleEn: 'Slump Consistency Test for Fresh Concrete Placement',
    isMandatory: true,
    applicableElements: ['columns', 'beams', 'slabs', 'footings'],
    category: 'إعداد الموقع والصب',
    officialTextAr: `1. يجب إجراء اختبار الهبوط (Slump Test) بواسطة فني المختبر المعتمد بالموقع لكل شاحنة خرسانة قبل التصريح ببدء الصب.
2. حدود الهبوط: للخرسانة التقليدية 100-150 ملم (±25 ملم تفاوت)، وللخرسانة ذاتية الدمك (SCC) يجب قياس انسياب الهبوط (Slump Flow) بين 600-750 ملم.
3. أخذ مكعبات الاختبار: يلزم أخذ 6 مكعبات (أو أسطوانات) خرسانية لكل 50-100 م³ للكسر على عمر 7 و28 يوماً للتحقق من مقاومة الضغط f'c.`,
    officialTextEn: 'Slump test must be conducted on every truck. Slump range: 100-150 mm (±25 mm). 6 sample cubes per 50-100 m3 required.',
    highlightedKeyTextAr: '«فحص الهبوط الإلزامي لكل شاحنة وأخذ مكعبات الاختبار للكسر عند 7 و28 يوماً»',
    tolerancesAr: 'التفاوت المسموح في اختبار الهبوط: ±25 ملم عن القيمة المحددة في بطاقة الخلطة.',
    tolerancesEn: 'Slump tolerance: ±25 mm.',
    commonViolations: ['صب الخرسانة دون إجراء اختبار الهبوط بالموقع', 'هبوط يتجاوز 200 ملم لخلطة تقليدية يدل على زيادة مفرطة في الماء'],
    rectificationGuidance: 'إجراء الاختبار فوراً بمخروط الهبوط القياسي وتسجيل النتيجة ومطابقتها مع تذكرة التسليم واعتماد مهندس الإشراف.',
  },

  // Wall Ties & Masonry - SBC 305 Clause 6.2.1
  '305.6.2.1': {
    code: 'SBC 305',
    codeNameAr: 'كود أعمال المباني الطوبية والبلوك',
    codeNameEn: 'Saudi Masonry Code',
    chapter: 'الباب 6 - ربط وتثبيت قواطع البلوك بالهيكل الإنشائي',
    clauseNumber: 'بند 6.2.1',
    clauseTitleAr: 'ربط الجدران بالأعمدة والجسور بكانات مجلفنة (Masonry Wall Ties)',
    clauseTitleEn: 'Wall Ties and Anchors to Concrete Structural Frames',
    isMandatory: true,
    applicableElements: ['general', 'finishing_insulation'],
    category: 'أعمال البلوك والمباني',
    officialTextAr: `1. يجب ربط جدران البلوك بالأعمدة والجسور الخرسانية المجاورة باستخدام كانات حديدية مجلفنة غير قابلة للصدأ (Galvanized Wall Ties) بسمك لا يقل عن 1.5 ملم كل مدماكين من البلوك (كل 40 سم رأسياً).
2. تثبيت الكانات بمسامير طلقة (Drive Pins) في الخرسانة وتثبيتها بالمونة داخل فواصل البلوك مع استخدام شبك تسليح مجلفن أو فايبر في أركان التقاء الجدران لمنع الشروخ الرأسية.`,
    officialTextEn: 'Galvanized wall ties every 2 masonry courses (40 cm vertical) anchored to concrete columns with power-actuated fasteners.',
    highlightedKeyTextAr: '«تثبيت كانات مجلفنة كل 40 سم رأسياً وشبك فايبر لمنع شروخ الفصل الرأسية»',
    tolerancesAr: 'حظر بناء أي جدار بلوك ملاصق لعمود خرساني بدون كانات ربط ميكانيكية.',
    tolerancesEn: 'Zero tolerance for unanchored masonry walls.',
    commonViolations: ['بناء البلوك ملاصقاً للعمود دون كانات حديدية مما يسبب شرخ انفصال رأسي فوري', 'استخدام أسياخ حديد عادية تصدأ وتتلف اللياسة'],
    rectificationGuidance: 'تثبيت كانات مجلفنة بمسامير طلقة صلبة وإحكام المونة بين البلوك والعمود وتثبيت شبك فايبر 20 سم فوق الفاصل قبل اللياسة.',
  },

  // Concrete Lintels - SBC 305 Clause 8.4
  '305.8.4': {
    code: 'SBC 305',
    codeNameAr: 'كود أعمال المباني الطوبية والبلوك',
    codeNameEn: 'Saudi Masonry Code',
    chapter: 'الباب 8 - الأعتاب الخرسانية المسلحة فوق الفتحات',
    clauseNumber: 'بند 8.4',
    clauseTitleAr: 'تسليح وركوب الأعتاب الخرسانية فوق الفتحات (Concrete Lintels Over Openings)',
    clauseTitleEn: 'Reinforced Concrete Lintels Over Doors and Window Openings',
    isMandatory: true,
    applicableElements: ['general', 'finishing_insulation'],
    category: 'أعمال البلوك والمباني',
    officialTextAr: `1. يجب صب أعتاب خرسانية مسلحة فوق كافة فتحات الأبواب والشبابيك في جدران البلوك.
2. ركوب العتب: يجب ألا يقل طول ركوب العتب (Bearing Length) على جانبي الجدار عن 200 ملم (20 سم) أو ربع بحر الفتحة أيهما أكبر.
3. التسليح: لا يقل التسليح الطولي السفلي عن سيخين قطر 12 ملم (2Φ12) مع كانات مغلقة قطر 8 ملم كل 150 ملم لمقاومة عزوم الانحناء وقوى القص ومنع الشروخ القطرية.`,
    officialTextEn: 'Reinforced lintels over all openings with minimum 200 mm bearing length on each jamb and min 2Φ12 reinforcement.',
    highlightedKeyTextAr: '«ركوب العتب الخرساني لا يقل عن 20 سم على كل جانب مع تسليح لا يقل عن 2Φ12»',
    tolerancesAr: 'طول ركوب العتب لا يقل عن 200 ملم تحت أي ظرف.',
    tolerancesEn: 'Bearing length minimum 200 mm.',
    commonViolations: ['ركوب قصير للعتب (أقل من 10 سم) مسبباً شروخ قص مائلة عند أركان الشبابيك', 'عدم صب أعتاب فوق الفتحات والاعتماد على البلوك'],
    rectificationGuidance: 'إزالة مدماك البلوك الضعيف وصب عتب خرساني مسلح مسبق الصب أو مصبوب بالموقع بركوب 20 سم وتسليح مطابق للكود.',
  },

  // Foundation Bituminous Waterproofing - SBC 303 Clause 5.2.3
  '303.5.2.3': {
    code: 'SBC 303',
    codeNameAr: 'كود التربة والأساسات والجدران الاستنادية',
    codeNameEn: 'Saudi Soil and Foundations Code',
    chapter: 'الباب 5 - عزل وحماية الأساسات والخرسانة المدفونة',
    clauseNumber: 'بند 5.2.3',
    clauseTitleAr: 'عزل الأساسات ورقاب الأعمدة بالدهان البيتوميني (Foundation Waterproofing)',
    clauseTitleEn: 'Bituminous Protective Coating for Substructure Concrete',
    isMandatory: true,
    applicableElements: ['footings', 'tie_beams', 'columns'],
    category: 'التربة والأساسات',
    officialTextAr: `1. يجب عزل وحماية كافة الأسطح الخرسانية للقواعد المسلحة، ورقاب الأعمدة، والشناجات، وجدران الأقبية الملامسة للتربة بدهان بيتوميني مطاطي معتمد (Modified Bituminous Coating).
2. شروط التطبيق: دهان طبقتين متعامدتين على الأقل بسماكة جافة لا تقل عن 1.0 ملم بعد تنظيف السطح الخرساني وإزالة الزوائد وتغطية فواصل الصب.
3. حماية العزل: يجب حماية طبقة العزل بألواح حماية (Protection Boards) قبل بدء أعمال الردم لتجنب تجريحها بالصخور والردميات الحادة.`,
    officialTextEn: 'Two coats of approved rubberized bituminous waterproofing on all concrete in contact with soil (min 1.0 mm DFT) with protection board.',
    highlightedKeyTextAr: '«دهان طبقتين بيتومين مطاطي متعامدتين وتثبيت ألواح حماية قبل الردم»',
    tolerancesAr: 'تغطية مستمرة بنسبة 100% دون أي مناطق غير معزولة.',
    tolerancesEn: '100% continuous coverage with zero holidays or pinholes.',
    commonViolations: ['ردم القواعد بدون عزل بيتوميني أو دهان طبقة واحدة خفيفة غير مانعة للرطوبة', 'تجريح العزل أثناء الردم بدون ألواح حماية'],
    rectificationGuidance: 'تنظيف السطح من الأتربة ومعالجة التعشيش ثم تطبيق وجهين متعامدين من البيتومين المطاطي وحمايته بألواح بولي إيثيلين أو حماية كرتونية مقواة قبل الردم.',
  },

  // Site Supervision & Permits - SBC 201 Clause 104.3
  '201.104.3': {
    code: 'SBC 201',
    codeNameAr: 'كود البناء السعودي العام',
    codeNameEn: 'Saudi General Building Code',
    chapter: 'الباب 1 - الإدارة والتفتيش والتنظيم الهندسي',
    clauseNumber: 'بند 104.3',
    clauseTitleAr: 'التفتيش والإشراف الهندسي الميداني الإلزامي (Statutory Site Supervision)',
    clauseTitleEn: 'Mandatory Field Inspection and Approved Documents on Site',
    isMandatory: true,
    applicableElements: ['general', 'columns', 'footings', 'slabs', 'beams'],
    category: 'التنظيم والإشراف الميداني',
    officialTextAr: `1. يلزم وجود مكتب هندسي مشرف معتمد من الهيئة السعودية للمهندسين للإشراف على كافة مراحل التنفيذ الإنشائي بالمشروع.
2. المخططات المعتمدة: يجب الاحتفاظ بالنسخ الأصلية المختومة من المخططات التنفيذية ورخصة البناء الصادرة من منصة بلدي في موقع العمل في كافة الأوقات.
3. محاضر الاستلام الإلزامية: يحظر صب أي عنصر خرساني (قواعد، أعمدة، أسقف) قبل توقيع محضر استلام هندسي رسمي (Inspection Request - RFI) من المهندس المشرف والتأكد من استيفاء كافة اشتراطات كود البناء السعودي.`,
    officialTextEn: 'Licensed engineering supervising consultant mandatory. Approved stamped drawings must be on site. No pour without signed RFI.',
    highlightedKeyTextAr: '«إلزامية تواجد المخططات المعتمدة وتوقيع محضر الاستلام الهندسي RFI قبل الصب»',
    tolerancesAr: 'عدم جواز استئناف أي مرحلة إنشائية لاحقة بدون اعتماد هندسي رسمي للمرحلة السابقة.',
    tolerancesEn: 'Zero tolerance for uninspected or unapproved concrete pours.',
    commonViolations: ['الصب دون إخطار أو استلام المهندس المشرف', 'عدم وجود مخططات إنشائية معتمدة بالموقع'],
    rectificationGuidance: 'إصدار أمر إيقاف فوري للأعمال وطلب كشف هندسي تفصيلي وإجراء اختبارات القلب الخرساني (Core Test) أو الموجات فوق الصوتية للتحقق من سلامة العنصر المنفذ دون إشراف.',
  },

  // Fire Barriers & Firestops - SBC 801 Clause 707.3
  '801.707.3': {
    code: 'SBC 801',
    codeNameAr: 'كود الحماية والسلامة من الحرائق',
    codeNameEn: 'Saudi Fire Protection Code',
    chapter: 'الباب 7 - حواجز وفواصل مقاومة الحريق واختراقات التمديدات',
    clauseNumber: 'بند 707.3',
    clauseTitleAr: 'إحكام غلق اختراقات التمديدات بمصدات الحريق (Firestop Penetrations)',
    clauseTitleEn: 'Through-Penetration Firestop Systems & Fire Barriers',
    isMandatory: true,
    applicableElements: ['mep_sleeves', 'general', 'finishing_insulation'],
    category: 'السلامة والحرائق',
    officialTextAr: `1. يجب إحكام غلق كافة الفتحات واختراقات مواسير التمديدات الميكانيكية والصحية والكهربائية (MEP Penetrations) المارة عبر الجدران والأسقف المقاومة للحريق بأنظمة مصدات حريق معتمدة (UL Listed Firestop Systems).
2. يجب أن تحقق مواد سد الفراغات (Firestop Sealants & Collars) نفس درجة مقاومة الجدار أو البلاطة للحريق (لا تقل عن ساعتين 2-Hour Fire Rating).
3. يمنع منعاً باتاً ترك أي فجوة أو فراغ هوائي حول الكوابل ومجاري الهواء يسمح بانتقال الدخان واللهب والغازات السامة بين الأدوار.`,
    officialTextEn: 'All MEP penetrations through fire-rated assemblies must be sealed with UL-listed firestop systems matching the barrier endurance.',
    highlightedKeyTextAr: '«سد اختراقات التمديدات بمواد مانعة لانتشار اللهب والدخان معتمدة تحقق مقاومة ساعتين»',
    tolerancesAr: 'عدم السماح بوجود أي فتحات نافذة غير معالجة بمصدات الحريق المعتمدة.',
    tolerancesEn: 'Zero tolerance for unsealed through-penetrations.',
    commonViolations: ['ترك فتحات مواسير الصرف والتكييف بين الأدوار دون سد بمونة مانعة للحريق', 'استخدام رغوة البولي يوريثان العادية سريعة الاشتعال بدلاً من معجون الفايرستوب المعتمد'],
    rectificationGuidance: 'إزالة المواد القابلة للاشتعال وتثبيت أطواق مانعة للحريق (Firestop Collars) ومعجون سيليكوني معتمد مانع للحريق (Hilti / 3M Firestop) مع شهادة اختبار معتمدة.',
  },

  // Thermal Envelope & U-Value - SBC 601 Clause 5.3.1
  '601.5.3.1': {
    code: 'SBC 601',
    codeNameAr: 'كود كفاءة الطاقة للمباني غير السكنية والتجارية',
    codeNameEn: 'Saudi Energy Conservation Code',
    chapter: 'الباب 5 - متطلبات العزل الحراري للغلاف الخارجي للمبنى',
    clauseNumber: 'بند 5.3.1',
    clauseTitleAr: 'معامل الانتقال الحراري للجدران والأسقف الخارجية (Thermal Transmittance U-Value)',
    clauseTitleEn: 'Building Thermal Envelope Maximum U-Values for Walls and Roofs',
    isMandatory: true,
    applicableElements: ['finishing_insulation', 'general'],
    category: 'كفاءة الطاقة والعزل',
    officialTextAr: `1. يجب ألا يتجاوز معامل الانتقال الحراري الكلي (U-Value) للجدران الخارجية للمباني 0.342 W/m²·K وللأسطح الخارجية 0.20 W/m²·K لكافة مناطق المملكة المناخية وفق متطلبات المركز السعودي لكفاءة الطاقة (SEEC).
2. الجدار المزدوج المعزول: يلزم استخدام نظام الجدار المزدوج بفاصل عزل حراري مستمر من ألواح البوليسترين المبثوق (XPS) بكثافة لا تقل عن 35 كجم/م³ وسماكة لا تقل عن 50 ملم أو البولي يوريثان.
3. الجسور الحرارية: يجب عزل كافة الأعمدة والكمرات الخرسانية الخارجية بكسوة عازلة لمنع تسرب الحرارة والتكثف الداخلي.`,
    officialTextEn: 'Maximum envelope U-value: 0.342 W/m2·K for exterior walls and 0.20 W/m2·K for roofs. Continuous XPS/PU insulation required.',
    highlightedKeyTextAr: '«معامل U-value للجدران لا يتجاوز 0.342 وللأسقف 0.20 مع عزل الأعمدة الخارجية»',
    tolerancesAr: 'إلزامية العزل الحراري الكامل للغلاف الخارجي لاعتماد إطلاق التيار الكهربائي.',
    tolerancesEn: 'Mandatory compliance required for municipal occupancy certificate & grid power connection.',
    commonViolations: ['بناء جدار خارجي فردي بدون عزل', 'انقطاع ألواح العزل عند الأعمدة الخرسانية مما يخلق جسوراً حرارية مفرطة'],
    rectificationGuidance: 'إضافة طبقة عزل حراري خارجية بنظام EIFS أو بناء جدار مزدوج داخلي مع ألواح XPS وسد الفواصل بشريط ألومنيوم معتمد.',
  },

  // Residential Ceiling Heights - SBC 1101 Clause 3.1.5
  '1101.3.1.5': {
    code: 'SBC 1101',
    codeNameAr: 'كود المباني السكنية العامة',
    codeNameEn: 'Saudi Residential Building Code',
    chapter: 'الباب 3 - المتطلبات المعمارية والبيئية للغرف السكنية',
    clauseNumber: 'بند 3.1.5',
    clauseTitleAr: 'الارتفاع الصافي للغرف السكنية والتهوية الطبيعية (Ceiling Height & Ventilation)',
    clauseTitleEn: 'Clear Ceiling Heights for Habitable Rooms and Natural Ventilation',
    isMandatory: true,
    applicableElements: ['general', 'finishing_insulation'],
    category: 'المباني السكنية',
    officialTextAr: `1. الارتفاع الصافي للغرف: يجب ألا يقل الارتفاع الصافي الحر من منسوب البلاط النهائي إلى أسفل نقطة في السقف المستعار أو الكمرات الساقطة عن 2.70 متر لكافة الغرف السكنية والصالات ومجالس الاستقبال.
2. الممرات والحمامات: يسمح بالنزول بالارتفاع إلى 2.30 متر كحد أدنى للممرات، والمطابخ، ودورات المياه، وغرف الغسيل.
3. مساحة التهوية والإضاءة الطبيعية: يجب ألا تقل مساحة النوافذ المفتوحة للتهوية الطبيعية عن 4% من مساحة أرضية الغرفة، ومساحة الزجاج المضيء عن 8% من مساحة الغرفة.`,
    officialTextEn: 'Habitable rooms clear height min 2.70 m. Bathrooms/corridors min 2.30 m. Natural ventilation min 4% floor area.',
    highlightedKeyTextAr: '«الارتفاع الصافي لا يقل عن 2.70 متر للغرف و2.30 متر للممرات والحمامات»',
    tolerancesAr: 'التفاوت المسموح في الارتفاع النهائي: ±20 ملم.',
    tolerancesEn: 'Height tolerance: ±20 mm.',
    commonViolations: ['انخفاض السقف الجبسي المستعار في الصالات دون 2.60 متر', 'ممرات تكييف هابطة تقطع ارتفاع الغرف'],
    rectificationGuidance: 'إعادة ضبط مناسيب تعليق الجبس بورد واستخدام مجاري تكييف أفقية عريضة (Slim Ducts) للحفاظ على ارتفاع 2.70 م.',
  },

  // Road & Pavements Layers - SBC 401 Clause 401.3.1
  '401.3.1': {
    code: 'SBC 401',
    codeNameAr: 'كود الطرق والأرصفة الحضرية ومواصفات الأمانات',
    codeNameEn: 'Saudi Road & Pavements Code (SBC 401)',
    chapter: 'الباب 3 - تصنيف طبقات الرصف ومواد الأساس والأساس المساعد',
    clauseNumber: 'بند 401.3.1',
    clauseTitleAr: 'تصنيف طبقات الرصف الإنشائية ومواصفات الأساس المساعد والحجري (Pavement Layers)',
    clauseTitleEn: 'Pavement Structural Layers Classification & Subbase/Base Course Quality',
    isMandatory: true,
    applicableElements: ['roads_pavements', 'general'],
    category: 'الأرصفة والطرق',
    officialTextAr: `1. تصنيف طبقات الرصف الإنشائية:
- طبقة ما تحت الأساس (Subgrade Soil): تسوية ودمك بكثافة لا تقل عن 95% (AASHTO T-180).
- طبقة الأساس المساعد (Aggregate Subbase): ركام متدرج معتمد بنسبة كاليفورنيا للتحمل CBR لا تقل عن 50-60%، ونسبة دمك حقلي لا تقل عن 98% إلى 100%.
- طبقة الأساس الحجري المكسر (Aggregate Base Course فئة A أو B): ركام مكسر 100%، CBR لا يقل عن 80% إلى 100%، ونسبة دمك 100%.
- طبقة التشريب البيتوميني (Prime Coat MC-70): بمعدل رش 0.65 إلى 1.75 لتر/م² فوق الأساس الحجري مع فترة معالجة 48 ساعة.
- الطبقة الرابطة الإسفلتية (Binder Course): ركام متدرج مع أسفلت 60/70.
- طبقة اللصق البيتوميني (Tack Coat RC-70 أو مستحلب كاتيوني SS-1h): بمعدل 0.15 إلى 0.35 لتر/م².
- الطبقة السطحية الإسفلتية (Wearing Surface Course): خلطة إسفلتية ساخنة محققة لاشتراطات مارشال (ثبات لا يقل عن 1000 كجم).`,
    officialTextEn: 'Pavement layers classification: Subgrade (>=95% compaction), Aggregate Subbase (CBR>=60%, 98-100% compaction), Crushed Base Course (CBR>=80-100%, 100% compaction), Prime Coat MC-70, Binder Course, Tack Coat RC-70, and Wearing Surface Course.',
    highlightedKeyTextAr: '«دمك طبقة الأساس الحجري بنسبة 100% وCBR لا يقل عن 80-100% مع رش طبقة التشريب MC-70»',
    tolerancesAr: 'نسبة الدمك لا تقل عن 100% لطبقة الأساس و98% للأساس المساعد (AASHTO T-180).',
    tolerancesEn: 'Compaction tolerance: min 100% for base course, min 98% for subbase.',
    commonViolations: [
      'استخدام ركام غير متدرج أو به شوائب طينية تتجاوز الحدود المسموحة.',
      'عدم الوصول لنسبة الدمك المحددة 100% والصب أو السفلتة قبل ظهور نتائج مخروط الرمل (Sand Cone).',
      'إهمال طبقة التشريب MC-70 أو السفلتة المباشرة قبل جفافها وتطاير المذيبات.',
    ],
    rectificationGuidance: 'كشط أو إعادة حرث الطبقة غير المطابقة، وإضافة ركام متدرج لضبط المنحنى، والرش بالماء بنسبة الرطوبة المثلى (OMC) وإعادة الدمك بمداحل ثقيلة حتى تحقيق 100% واعتماد المهندس المشرف.',
  },

  // Road & Pavements Thicknesses - SBC 401 Clause 401.4.2
  '401.4.2': {
    code: 'SBC 401',
    codeNameAr: 'كود الطرق والأرصفة الحضرية ومواصفات الأمانات',
    codeNameEn: 'Saudi Road & Pavements Code (SBC 401)',
    chapter: 'الباب 4 - السماكات التصميمية لطبقات الرصف حسب فئات الشوارع والحمولات',
    clauseNumber: 'بند 401.4.2',
    clauseTitleAr: 'السماكات المطلوبة لطبقات الرصف الإسفلتية والترابية (Pavement Layer Thicknesses)',
    clauseTitleEn: 'Design Thickness Requirements for Pavement Layers Based on Traffic Class',
    isMandatory: true,
    applicableElements: ['roads_pavements', 'general'],
    category: 'الأرصفة والطرق',
    officialTextAr: `1. مصفوفة السماكات التصميمية الملزمة حسب تصنيف الشارع وحجم المرور التراكمي (ESALs):
- شوارع محلية وممرات سكنية (حمولات خفيفة): أساس مساعد 15 سم + أساس حجري 15 سم + رابطة 5 سم + سطحية 4 سم.
- شوارع تجميعية وتجارية (حمولات متوسطة): أساس مساعد 20 سم + أساس حجري 15-20 سم + رابطة 6 سم + سطحية 5 سم.
- شوارع شريانية ومحاور رئيسية (حمولات ثقيلة): أساس مساعد 25-30 سم + أساس حجري 20 سم + رابطة 7-8 سم + سطحية 5 سم.
- أرصفة المشاة والساحات (Interlocking Pavers): فرشة رمل دكة نظيف خشن 3-5 سم + بلاط إنترلوك خرساني مسبق الصب C35 بسمك 6 سم للمشاة و8 سم لمواقف وعبور السيارات + أساس مساعد 10-15 سم.`,
    officialTextEn: 'Mandatory thickness matrix: Local streets (15cm subbase, 15cm base, 5cm binder, 4cm surface), Collector (20cm subbase, 15-20cm base, 6cm binder, 5cm surface), Arterial (25-30cm subbase, 20cm base, 7-8cm binder, 5cm surface). Sidewalks: 6cm interlock pavers on 3-5cm sand over 10-15cm subbase.',
    highlightedKeyTextAr: '«الالتزام بالسماكات المعتمدة: السطحية لا تقل عن 4-5 سم، والرابطة 5-7 سم، وبلاط المشاة 6-8 سم»',
    tolerancesAr: 'التفاوت الأقصى في سمك الطبقة المنفذة: -5 مم في النقطة الفردية، وألا يتجاوز النقص التراكمي في إجمالي القطاع 5%.',
    tolerancesEn: 'Thickness tolerance: max -5 mm at individual cores, cumulative deficit <= 5%.',
    commonViolations: [
      'تنفيذ طبقة سطحية بسماكة ناقصة (أقل من 3.5 سم بدلاً من 4-5 سم).',
      'هبوط بلاط الإنترلوك بسبب زيادة سمك رمل الفرشة عن 5 سم أو عدم دمك الأساس المساعد.',
      'تآكل واقتلاع الطبقة السطحية نتيجة قلة سماكة الأسفلت وضعف الترابط مع الرابطة.',
    ],
    rectificationGuidance: 'أخذ عينات لبية (Cores) لفحص السماكة، وفي حال وجود عجز يتجاوز 5 مم يلزم المقاول بكشط الطبقة وإعادة رصفها بالسماكة المعتمدة على نفقته الخاصة.',
  },

  // Road Smoothness, Levels & Slopes - SBC 401 Clause 401.5.3
  '401.5.3': {
    code: 'SBC 401',
    codeNameAr: 'كود الطرق والأرصفة الحضرية ومواصفات الأمانات',
    codeNameEn: 'Saudi Road & Pavements Code (SBC 401)',
    chapter: 'الباب 5 - معايير الاستواء والمناسيب والميول الطولية والعرضية',
    clauseNumber: 'بند 401.5.3',
    clauseTitleAr: 'معايير الاستواء بالقدة 3 م والمناسيب والميول الطولية والعرضية (Smoothness & Slopes)',
    clauseTitleEn: 'Surface Smoothness (3m Straightedge), Finished Levels & Drainage Slopes',
    isMandatory: true,
    applicableElements: ['roads_pavements', 'general'],
    category: 'الأرصفة والطرق',
    officialTextAr: `1. اختبار الاستواء بالقدة 3 أمتار (3-Meter Straightedge Test):
- الطبقة السطحية الإسفلتية: أقصى تفاوت مسموح به هو 3 ملم تحت القدة في أي اتجاه.
- الطبقة الرابطة الإسفلتية: أقصى تفاوت مسموح به هو 6 ملم تحت القدة.
- طبقة الأساس الحجري: أقصى تفاوت مسموح به هو 8 ملم تحت القدة.
2. الميول العرضية لتصريف المياه (Cross Slope / Camber):
- مسار الطريق: ميل عرضي من 1.5% إلى 2.5% من منتصف الطريق باتجاه المجرى الجانبي للبلدورة.
- أرصفة المشاة: ميل عرضي منتظم من 1.5% إلى 2.0% باتجاه حافة الشارع لمنع تجمع مياه الأمطار داخل مسار المشاة.
3. الميول الطولية وتصريف السيول (Longitudinal Slopes):
- ميل طولي لا يقل عن 0.5% عند حوض البلدورة (Gutter) لتأمين سريان مياه الأمطار نحو مصائد السيول (Catch Basins) ومنع تشكل البرك والمياه الراكدة (Ponding).
4. مطابقة المناسيب مع المنشآت الملحقة:
- ضبط منسوب الرصف مع أغطية المناهل وغرف التفتيش ومصائد الأمطار بتفاوت لا يتجاوز ±6 ملم (Flush Alignment).`,
    officialTextEn: 'Straightedge test (3m): max 3mm for surface, 6mm for binder, 8mm for base. Cross slope: 1.5-2.5% for roads, 1.5-2.0% for sidewalks towards road. Longitudinal gutter slope min 0.5% to avoid ponding. Finished tolerance with manholes: ±6mm.',
    highlightedKeyTextAr: '«أقصى تفاوت استواء 3 مم بالقدة للسطحية، وميل عرضي 1.5-2.5% وميل طولي ≥ 0.5% لمنع تجمع المياه»',
    tolerancesAr: 'استواء بالقدة: ≤ 3 مم للسطحية، تفاوت المنسوب النهائي مع المناهل ومصائد السيول: ±6 مم.',
    tolerancesEn: 'Straightedge deviation <= 3 mm. Level tolerance with manhole covers <= ±6 mm.',
    commonViolations: [
      'تجمع مياه راكدة (Ponding) بعمق يتجاوز 15 مم على جانب الرصيف نتيجة انعدام الميل الطولي.',
      'تموج السطح الإسفلتي وتفاوت يتجاوز 8 مم تحت القدة مما يؤثر على سلامة القيادة.',
      'بروز أو هبوط فوهات مصائد الأمطار أو أغطية الصرف الصحي عن مستوى سطح الإسفلت.',
    ],
    rectificationGuidance: 'كشط المناطق المتموجة بآلة التفريز وإعادة السفلتة لضبط الميول، وإعادة وزن أغطية المناهل لتتطابق تماماً مع المنسوب النهائي المعتمد.',
  },

  // Kerbstones & Concrete Haunching - SBC 401 Clause 401.6.4
  '401.6.4': {
    code: 'SBC 401',
    codeNameAr: 'كود الطرق والأرصفة الحضرية ومواصفات الأمانات',
    codeNameEn: 'Saudi Road & Pavements Code (SBC 401)',
    chapter: 'الباب 6 - مواصفات البلدورات الخرسانية وفرشة التثبيت والظهر الخرساني الساند',
    clauseNumber: 'بند 401.6.4',
    clauseTitleAr: 'مواصفات البلدورات وقاعدة التثبيت والظهر الخرساني الساند (Kerbstones & Haunching)',
    clauseTitleEn: 'Concrete Kerbstones Quality, Bedding Foundation and Backing Concrete Haunching',
    isMandatory: true,
    applicableElements: ['roads_pavements', 'general'],
    category: 'الأرصفة والطرق',
    officialTextAr: `1. مواصفات البلدورات الخرسانية مسبقة الصب (Precast Kerbstones):
- يجب أن تصنع من خرسانة مسبقة الصب برتبة لا تقل عن C30 (مقاومة مميزة 30 ميجاباسكال) ونسبة امتصاص للماء لا تتجاوز 6% لمقاومة الكبريتات والأملاح.
- حواف مشطوفة (Chamfered Edges) خالية من الشروخ والكسور والتعشيش.
2. فرشة التثبيت الخرسانية (Concrete Bedding):
- تثبت البلدورات على فرشة خرسانية عادية C20 بسماكة لا تقل عن 10 إلى 15 سم وبعرض يزيد عن قاعدة البلدورة بمقدار 10 سم من كل جانب.
3. الظهر الخرساني الساند الإلزامي (Concrete Haunching / Backing):
- يلزم صب مثلث خرساني ساند (Haunching) خلف البلدورة برتبة C20 بارتفاع لا يقل عن ثلثي (2/3) ارتفاع البلدورة وبزاوية ميل 45 درجة، لتدعيمها ضد قوى الصدم الناتجة عن إطارات المركبات ومقاومة الانقلاب والانزياح.
4. كاشف البلدورة (Kerb Face Exposure):
- كاشف البلدورة الظاهر فوق الإسفلت يجب أن يتراوح بين 12 إلى 15 سم للشوارع العادية.
- يهبط الكاشف إلى منسوب الصفر (0 إلى 2.5 سم) عند منحدرات ذوي الإعاقة (Drop Kerbs) ومداخل مواقف السيارات.`,
    officialTextEn: 'Precast kerbstones min C30 (30 MPa, water absorption < 6%). Installed on C20 concrete bed (10-15 cm) with mandatory triangular concrete haunching backing at 45 deg up to 2/3 curb height. Exposed face 12-15 cm, lowered to 0-2.5 cm at curb ramps.',
    highlightedKeyTextAr: '«صب ظهر خرساني ساند (Haunching) بارتفاع ثلثي البلدورة بزاوية 45° وكاشف ظاهر 12-15 سم»',
    tolerancesAr: 'استقامة خط البلدورات: ±3 مم / 3 أمتار، تفاوت ارتفاع الكاشف: ±5 مم.',
    tolerancesEn: 'Alignment tolerance: ±3 mm per 3 meters. Face exposure tolerance: ±5 mm.',
    commonViolations: [
      'غياب الظهر الخرساني الساند (Haunching) والاكتفاء بالردم الترابي مما يسبب انقلاب البلدورة عند ضغط السيارات.',
      'انحراف وتموج واضح في خط البلدورات وتفاوت الارتفاع بين القطع المجاورة.',
      'تثبيت البلدورات مباشرة على التراب بدون فرشة خرسانية C20.',
    ],
    rectificationGuidance: 'إزالة القطع المنحرفة، وحفر التراب خلف البلدورة وصب فرشة خرسانية C20 ومثلث الظهر الساند (Haunching) بالارتفاع والميل النظامي مع وزن الخيط والاستقامة.',
  },

  // Road & Kerb Joints - SBC 401 Clause 401.7.5
  '401.7.5': {
    code: 'SBC 401',
    codeNameAr: 'كود الطرق والأرصفة الحضرية ومواصفات الأمانات',
    codeNameEn: 'Saudi Road & Pavements Code (SBC 401)',
    chapter: 'الباب 7 - فواصل التمدد والهبوط والترابط في البلدورات والأرصفة ومسارات المشاة',
    clauseNumber: 'بند 401.7.5',
    clauseTitleAr: 'فواصل التمدد والهبوط والترابط في البلدورات ومسارات المشاة (Road & Kerb Joints)',
    clauseTitleEn: 'Expansion, Contraction & Construction Joints in Kerbstones & Pedestrian Walkways',
    isMandatory: true,
    applicableElements: ['roads_pavements', 'general'],
    category: 'الأرصفة والطرق',
    officialTextAr: `1. فواصل التمدد في خط البلدورات (Kerb Expansion Joints):
- يجب تنفيذ فواصل تمدد بعرض 10 إلى 15 ملم كل 10 إلى 15 متراً طولياً على طول خط البلدورة، وكذلك عند نقاط الالتقاء مع المنشآت الثابتة والمباني وزوايا المنعطفات.
- ملء الفاصل بألواح حشو مرنة غير قابلة للتعفن (Impregnated Fiberboard / Closed-cell Foam) وسد الثلث العلوي بمعجون سيليكوني أو بولي يوريثان مرن مقاوم للأشعة فوق البنفسجية.
2. فواصل التحكم والانكماش (Contraction Joints):
- عمل فواصل تحكم كل 3 إلى 5 أمتار في الخرسانة الساندة وفرشة التثبيت لمنع التشققات العشوائية.
3. المونة الأسمنتية بين قطع البلدورات (Joint Mortar):
- ملء الفواصل بين قطع البلدورات بمونة أسمنتية بنسبة 1 أسمنت : 3 رمل خشن ناعم بسماكة منتظمة 5 إلى 10 ملم مع شطف الحواف (Joint Chamfering) بشكل هندسي أنيق، أو تركها فواصل جافة مشطوفة حسب المواصفات المعتمدة.
4. فواصل بلاط الأرصفة (Interlock Paving Joints):
- فواصل بين حبات الإنترلوك بسماكة 2 إلى 3 ملم تملأ برمل سيليسي ناعم وجاف تماماً ومدموك بالهزاز المطاطي.`,
    officialTextEn: 'Kerb expansion joints: 10-15 mm width every 10-15 meters with preformed joint filler and elastomeric sealant. Contraction joints every 3-5 meters. Grout mortar joints 5-10 mm neatly chamfered. Interlock joints 2-3 mm filled with dry silica sand.',
    highlightedKeyTextAr: '«تنفيذ فواصل تمدد كل 10-15 متراً بمادة مالئة مرنة 10-15 مم، وترويب الفواصل بمونة منتظمة 5-10 مم»',
    tolerancesAr: 'عرض فاصل التمدد: 10 إلى 15 مم، فراغ المونة بين القطع: 5 إلى 10 مم.',
    tolerancesEn: 'Expansion joint width: 10-15 mm, mortar joint width: 5-10 mm.',
    commonViolations: [
      'عدم تنفيذ فواصل التمدد في خط البلدورات مما يسبب تكسرها وتشظيها بفعل التمدد الحراري الصيفي.',
      'ترك فواصل متسعة وغير مروبة تتراكم فيها الأتربة والمياه وتنمو فيها الأعشاب الضارة.',
      'استخدام مواد مالئة قابلة للتحلل وغير معتمدة في فواصل التمدد.',
    ],
    rectificationGuidance: 'قص فواصل تمدد بقرص الماس الميكانيكي كل 12 متراً وتفريغ المونة التالفة وإعادة الترويب بمونة أسمنتية غير منكمشة ووضع حشوة الفلين والسيليكون المرن المعتمد.',
  },
};

/**
 * Intelligent Lookup function for full SBC Clause data
 */
export function getSBCFullClause(clauseQuery: string, allowDefaultFallback = true): SBCFullClause | null {
  if (!clauseQuery) return null;
  const clean = clauseQuery.trim().toLowerCase();
  if (!clean || clean === 'n/a' || clean === 'none' || clean === 'لا ينطبق' || clean === 'غير منطبق' || clean === '-') {
    return null;
  }

  // 1. Direct key match
  for (const [key, clause] of Object.entries(SBC_MASTER_CLAUSES)) {
    if (clean.includes(key) || clause.clauseNumber.toLowerCase().includes(clean)) {
      return clause;
    }
  }

  // Roads & Pavements SBC 401 Lookups
  if (clean.includes('بلدور') || clean.includes('kerb') || clean.includes('curb') || clean.includes('haunch') || clean.includes('ظهر خرساني') || clean.includes('401.6')) {
    return SBC_MASTER_CLAUSES['401.6.4'];
  }
  if (clean.includes('استواء') || clean.includes('قدة') || clean.includes('ميل') || clean.includes('ميول') || clean.includes('slope') || clean.includes('تجمع مياه') || clean.includes('ponding') || clean.includes('401.5')) {
    return SBC_MASTER_CLAUSES['401.5.3'];
  }
  if (clean.includes('سماك') || clean.includes('رصيف') || clean.includes('إنترلوك') || clean.includes('interlock') || clean.includes('thickness') || clean.includes('401.4')) {
    return SBC_MASTER_CLAUSES['401.4.2'];
  }
  if (clean.includes('طبقات') || clean.includes('رصف') || clean.includes('أساس') || clean.includes('أسفلت') || clean.includes('asphalt') || clean.includes('cbr') || clean.includes('دمك') || clean.includes('401.3') || clean.includes('401')) {
    return SBC_MASTER_CLAUSES['401.3.1'];
  }
  if (clean.includes('فاصل') || clean.includes('فواصل') || clean.includes('joint') || clean.includes('تمدد') || clean.includes('401.7')) {
    return SBC_MASTER_CLAUSES['401.7.5'];
  }

  // 2. Keyword match
  if (clean.includes('غطاء') || clean.includes('cover') || clean.includes('بسكوت') || clean.includes('spacer') || clean.includes('20.6')) {
    return SBC_MASTER_CLAUSES['20.6.1.3'];
  }
  if (clean.includes('كانات') || clean.includes('tie') || clean.includes('stirrup') || clean.includes('تكثيف') || clean.includes('25.7')) {
    return SBC_MASTER_CLAUSES['25.7.2'];
  }
  if (clean.includes('مساف') || clean.includes('صافي') || clean.includes('تلاصق') || clean.includes('25.2')) {
    return SBC_MASTER_CLAUSES['25.2.1'];
  }
  if (clean.includes('فك') || clean.includes('كيورينج') || clean.includes('معالج') || clean.includes('curing') || clean.includes('26.11')) {
    return SBC_MASTER_CLAUSES['26.11'];
  }
  if (clean.includes('حرار') || clean.includes('أجواء حارة') || clean.includes('32') || clean.includes('hot weather') || clean.includes('302.5.3') || clean.includes('5.3')) {
    return SBC_MASTER_CLAUSES['302.5.3'];
  }
  if (clean.includes('هبوط') || clean.includes('slump') || clean.includes('قوام') || clean.includes('302.6.1') || clean.includes('6.1')) {
    return SBC_MASTER_CLAUSES['302.6.1'];
  }
  if (clean.includes('نظاف') || clean.includes('خشب') || clean.includes('clean') || clean.includes('26.5.2')) {
    return SBC_MASTER_CLAUSES['26.5.2'];
  }
  if (clean.includes('تعشيش') || clean.includes('honeycomb') || clean.includes('انفصال') || clean.includes('26.5.3')) {
    return SBC_MASTER_CLAUSES['26.5.3'];
  }
  if (clean.includes('تراكب') || clean.includes('وصل') || clean.includes('splice') || clean.includes('25.4')) {
    return SBC_MASTER_CLAUSES['25.4.2'];
  }
  if (clean.includes('شرخ') || clean.includes('crack') || clean.includes('24.2')) {
    return SBC_MASTER_CLAUSES['24.2.3'];
  }
  if (clean.includes('بلوك') || clean.includes('طوب') || clean.includes('masonry') || clean.includes('ربط الجدران') || clean.includes('305')) {
    return SBC_MASTER_CLAUSES['305.6.2.1'];
  }
  if (clean.includes('عتب') || clean.includes('فتحات') || clean.includes('lintel') || clean.includes('8.4')) {
    return SBC_MASTER_CLAUSES['305.8.4'];
  }
  if (clean.includes('عزل') || clean.includes('بيتومين') || clean.includes('waterproof') || clean.includes('5.2.3')) {
    return SBC_MASTER_CLAUSES['303.5.2.3'];
  }
  if (clean.includes('دمك') || clean.includes('تربة') || clean.includes('soil') || clean.includes('303') || clean.includes('بروكتور')) {
    return SBC_MASTER_CLAUSES['303.4.1.2'];
  }
  if (clean.includes('إشراف') || clean.includes('رخصة') || clean.includes('بلدي') || clean.includes('rfi') || clean.includes('201')) {
    return SBC_MASTER_CLAUSES['201.104.3'];
  }
  if (clean.includes('مصدات') || clean.includes('فايرستوب') || clean.includes('firestop') || clean.includes('707')) {
    return SBC_MASTER_CLAUSES['801.707.3'];
  }
  if (clean.includes('حريق') || clean.includes('طوارئ') || clean.includes('fire') || clean.includes('1017')) {
    return SBC_MASTER_CLAUSES['1017.1'];
  }
  if (clean.includes('طاقة') || clean.includes('عزل حراري') || clean.includes('u-value') || clean.includes('601')) {
    return SBC_MASTER_CLAUSES['601.5.3.1'];
  }
  if (clean.includes('ارتفاع') || clean.includes('سكني') || clean.includes('ceiling') || clean.includes('1101')) {
    return SBC_MASTER_CLAUSES['1101.3.1.5'];
  }
  if (clean.includes('مواسير') || clean.includes('كهربا') || clean.includes('conduit') || clean.includes('501')) {
    return SBC_MASTER_CLAUSES['501.4.1'];
  }

  return allowDefaultFallback ? SBC_MASTER_CLAUSES['20.6.1.3'] : null;
}

/**
 * Resolves a validated dynamic impact deduction for a single finding based on its actual
 * extracted impactPoints and severity (never forces a fixed 95% or artificial bucket).
 */
export function resolveFindingImpactPoints(finding: { severity?: string; impactPoints?: number }): number {
  const sev = finding?.severity;
  if (sev === 'compliant') return 0;
  const raw = typeof finding?.impactPoints === 'number' && Number.isFinite(finding.impactPoints)
    ? Math.round(finding.impactPoints)
    : null;

  if (sev === 'critical') {
    if (raw !== null && raw >= 23 && raw <= 45) return raw;
    return 30;
  }
  if (sev === 'medium') {
    if (raw !== null && raw >= 10 && raw <= 22) return raw;
    return 14;
  }
  if (sev === 'minor') {
    if (raw !== null && raw >= 2 && raw <= 9) return raw;
    return 6;
  }
  return 0;
}

/**
 * Calculates the dynamic compliance score and formula breakdown strictly from the actual
 * extracted findings of each inspection (no fixed 95% cap or hardcoded clamp).
 * - Zero non-compliant defects => 100% Compliant & Approved
 * - Any real observations => 100% - sum(actual finding impactPoints), clamped to [0, 100]
 * - Stop-Work rejection triggers ONLY when at least one confirmed critical defect exists
 */
export function calculateComplianceScoreAndEquation(
  criticalCount: number,
  mediumCount: number,
  minorCount: number,
  language: 'ar' | 'en' = 'ar',
  findings?: Array<{ severity?: string; impactPoints?: number }>
): {
  score: number;
  formulaBreakdown: import('../types').ComplianceFormulaBreakdown;
  statusTextAr: string;
  statusTextEn: string;
} {
  let critDeduction = 0;
  let medDeduction = 0;
  let minDeduction = 0;

  if (Array.isArray(findings) && findings.length > 0) {
    for (const f of findings) {
      const pts = resolveFindingImpactPoints(f);
      if (f.severity === 'critical') critDeduction += pts;
      else if (f.severity === 'medium') medDeduction += pts;
      else if (f.severity === 'minor') minDeduction += pts;
    }
  } else {
    critDeduction = criticalCount * 30;
    medDeduction = mediumCount * 14;
    minDeduction = minorCount * 6;
  }

  const totalDeduction = Math.min(100, critDeduction + medDeduction + minDeduction);
  const rawScore =
    criticalCount === 0 && mediumCount === 0 && minorCount === 0
      ? 100
      : Math.max(0, Math.min(100, Math.round(100 - totalDeduction)));

  let statusTextAr = 'مطابق وسليم ومعتمد (SBC Compliant)';
  let statusTextEn = 'Compliant & Approved (SBC Compliant)';
  if (criticalCount > 0) {
    statusTextAr = 'مرفوض - يتطلب إيقاف وتصحيح هندسي فوري (SBC Non-Compliant)';
    statusTextEn = 'Rejected - Stop-Work & Immediate Rectification Required (SBC Non-Compliant)';
  } else if (mediumCount > 0) {
    statusTextAr = 'معتمد بتحفظات معالجة (Conditional Approval)';
    statusTextEn = 'Approved with Corrective Remarks';
  } else if (minorCount > 0) {
    statusTextAr = 'مطابق مع ملاحظات بسيطة قابلة للمعالجة أثناء العمل';
    statusTextEn = 'Compliant with Minor Remarks';
  }

  const isEn = language === 'en';
  const parts: string[] = [];
  if (critDeduction > 0) parts.push(isEn ? `Critical -${critDeduction}%` : `حرج -${critDeduction}%`);
  if (medDeduction > 0) parts.push(isEn ? `Medium -${medDeduction}%` : `متوسط -${medDeduction}%`);
  if (minDeduction > 0) parts.push(isEn ? `Minor -${minDeduction}%` : `بسيط -${minDeduction}%`);

  const formulaStr =
    parts.length > 0
      ? isEn
        ? `Dynamic Compliance = 100% - (${parts.join('+ ')}) = ${rawScore}%`
        : `الامتثال الديناميكي = 100% - (${parts.join('+ ')}) = ${rawScore}%`
      : isEn
      ? `Dynamic Compliance = 100% (No visual defects observed)`
      : `الامتثال الديناميكي = 100% (لا توجد مخالفات مرئية)`;

  let plainTextExplanation = '';
  if (isEn) {
    if (criticalCount > 0) {
      plainTextExplanation = `Calculated dynamically from the actual observed findings: (-${critDeduction}%) for confirmed critical defects${medDeduction + minDeduction > 0 ? ` and (-${medDeduction + minDeduction}%) for medium/minor findings` : ''}, yielding ${rawScore}% compliance with mandatory Stop-Work until rectified.`;
    } else if (mediumCount > 0 || minorCount > 0) {
      plainTextExplanation = `Calculated dynamically from the ${mediumCount + minorCount} actual field observation(s) extracted from the photo (total impact -${totalDeduction}%), yielding ${rawScore}% compliance without critical Stop-Work defects.`;
    } else {
      plainTextExplanation = `Execution is sound, regular, and fully compliant based on visual inspection of the attached photo (100% compliance).`;
    }
  } else {
    if (criticalCount > 0) {
      plainTextExplanation = `حُسبت النسبة ديناميكياً من الملاحظات الفعلية المستخرجة من الصورة: خصم (-${critDeduction}%) للعيوب الحرجة المؤكدة${medDeduction + minDeduction > 0 ? ` و(-${medDeduction + minDeduction}%) للملاحظات المتوسطة والبسيطة` : ''}، لتصبح النسبة ${rawScore}% مع إيقاف العمل بالبند لحين المعالجة.`;
    } else if (mediumCount > 0 || minorCount > 0) {
      plainTextExplanation = `حُسبت النسبة ديناميكياً من (${mediumCount + minorCount}) ملاحظة فعلية مستخرجة من الصورة بإجمالي أثر (-${totalDeduction}%) دون وجود عيوب حرجة، لتصبح نسبة الامتثال الفعلية ${rawScore}%.`;
    } else {
      plainTextExplanation = `التنفيذ سليم ومنتظم ومطابق بناءً على القراءة البصرية للصورة المرفقة دون مخالفات مرصودة (نسبة امتثال 100%).`;
    }
  }

  return {
    score: rawScore,
    statusTextAr,
    statusTextEn,
    formulaBreakdown: {
      formula: formulaStr,
      criticalWeight: critDeduction,
      mediumWeight: medDeduction,
      minorWeight: minDeduction,
      criticalDeduction: critDeduction,
      mediumDeduction: medDeduction,
      minorDeduction: minDeduction,
      calculatedScore: rawScore,
      statusDecision: isEn ? statusTextEn : statusTextAr,
      plainTextExplanation,
    },
  };
}

/**
 * Enriches a single finding objectively:
 * - Only attaches an SBC clause when genuinely applicable (never fabricates unrelated SBC 304 cover clauses)
 * - Never references a blueprint when hasBlueprint is false
 * - Preserves each finding's dynamic impactPoints and verificationStatus
 */
export function enrichFindingWithAccuracyStandards(
  finding: import('../types').Finding,
  index: number = 0,
  hasBlueprint: boolean = false,
  language: 'ar' | 'en' = 'ar'
): import('../types').Finding {
  const isEn = language === 'en';
  const isCompliant = finding.severity === 'compliant';
  const rawSbcRef = (finding.sbcCodeReference || '').trim();
  const isSbcNA =
    !rawSbcRef ||
    rawSbcRef.toLowerCase() === 'n/a' ||
    rawSbcRef.toLowerCase() === 'none' ||
    rawSbcRef === 'لا ينطبق' ||
    rawSbcRef === 'غير منطبق' ||
    rawSbcRef === '-';

  const clause = !isSbcNA ? getSBCFullClause(rawSbcRef, false) : null;
  const cleanId = finding.id || `DEF-${String(index + 1).padStart(2, '0')}`;
  const impactPoints = resolveFindingImpactPoints(finding);

  let measuredValue = finding.measuredValue;
  let limitValue = finding.limitValue;
  let varianceText = finding.varianceText;
  let measurementSource = finding.measurementSource;
  let reasonForCodeSelection = finding.reasonForCodeSelection;

  const lowerTitle = (finding.title + '' + finding.visualEvidence).toLowerCase();

  if (!measuredValue) {
    measuredValue = isCompliant
      ? isEn
        ? 'Regular and sound in site photograph'
        : 'منتظم وسليم وفق الظاهر في الصورة'
      : isEn
      ? 'Requires field verification'
      : 'يتطلب تحققاً ميدانياً';
  }

  if (!limitValue) {
    limitValue =
      (isEn ? clause?.tolerancesEn : clause?.tolerancesAr) ||
      (hasBlueprint
        ? isEn
          ? 'Per attached blueprint & applicable SBC requirements'
          : 'وفق المخطط المرفق واشتراطات كود SBC المطبقة'
        : isEn
        ? 'Per field execution quality standards & applicable SBC'
        : 'وفق معايير جودة التنفيذ الميداني وكود SBC عند انطباقه');
  }

  if (!varianceText) {
    varianceText = isCompliant
      ? isEn
        ? 'Within acceptable field limits'
        : 'ضمن الحدود التنفيذية المقبولة'
      : isEn
      ? 'Requires on-site measurement to confirm'
      : 'يتطلب تحققاً وقياساً ميدانياً للتأكيد';
  }

  if (!measurementSource) {
    measurementSource = hasBlueprint
      ? isEn
        ? 'Comparison of site photograph against attached blueprint'
        : 'مقارنة صورة الموقع مع المخطط المرفق'
      : isEn
      ? 'Visual inspection of field site photograph'
      : 'المعاينة البصرية لصورة الموقع الميدانية';
  }

  if (!reasonForCodeSelection) {
    if (isSbcNA) {
      reasonForCodeSelection = isEn
        ? 'Evaluated under field execution quality criteria (no SBC code violation applicable).'
        : 'تقييم مباشر لجودة التنفيذ الميداني الظاهر في الصورة (لا تنطبق مخالفة بند كود SBC).';
    } else {
      reasonForCodeSelection = isEn
        ? `Referenced ${rawSbcRef} as the directly applicable Saudi Building Code provision for the observed field condition.`
        : `تم الاستناد إلى ${rawSbcRef} لانطباقه المباشر على الملاحظة المرصودة في الصورة.`;
    }
  }

  let responsibleParty = finding.responsibleParty || finding.rectificationPlan?.responsibleParty;
  let timeframe = finding.timeframe || finding.rectificationPlan?.timeframe;
  let priority =
    finding.priority ||
    finding.rectificationPlan?.priority ||
    (finding.severity === 'critical' ? 'urgent' : finding.severity === 'medium' ? 'high' : 'medium');

  if (!responsibleParty) {
    if (isCompliant) {
      responsibleParty = isEn ? 'No corrective action required' : 'لا يلزم — التنفيذ مطابق';
    } else if (lowerTitle.includes('بلدور') || lowerTitle.includes('بردور') || lowerTitle.includes('رصيف') || lowerTitle.includes('طريق') || lowerTitle.includes('curb') || lowerTitle.includes('kerb') || lowerTitle.includes('pave')) {
      responsibleParty = isEn
        ? 'Site Civil & Roadworks Execution Team'
        : 'فريق تنفيذ الأعمال المدنية والطرق والأرصفة';
    } else if (lowerTitle.includes('غطاء') || lowerTitle.includes('كانات') || lowerTitle.includes('تسليح') || lowerTitle.includes('حديد') || lowerTitle.includes('تراكب') || lowerTitle.includes('rebar') || lowerTitle.includes('cover') || lowerTitle.includes('stirrup')) {
      responsibleParty = isEn
        ? 'Rebar & Steel Fixing Execution Team'
        : 'فريق حدادة التسليح بالموقع';
    } else if (lowerTitle.includes('نظاف') || lowerTitle.includes('قوالب') || lowerTitle.includes('شوائب') || lowerTitle.includes('شدات') || lowerTitle.includes('formwork') || lowerTitle.includes('debris')) {
      responsibleParty = isEn
        ? 'Formwork & Site Preparation Team'
        : 'فريق الشدات وتجهيز الموقع';
    } else if (lowerTitle.includes('تعشيش') || lowerTitle.includes('دمك') || lowerTitle.includes('صب') || lowerTitle.includes('honeycomb') || lowerTitle.includes('concrete') || lowerTitle.includes('pour')) {
      responsibleParty = isEn
        ? 'Concrete Works Team under Supervising Engineer oversight'
        : 'فريق أعمال الخرسانة بإشراف المهندس المراقب';
    } else if (lowerTitle.includes('حريق') || lowerTitle.includes('مواسير') || lowerTitle.includes('كهربا') || lowerTitle.includes('fire') || lowerTitle.includes('mep') || lowerTitle.includes('conduit')) {
      responsibleParty = isEn ? 'MEP Execution Team' : 'فريق الأعمال الكهروميكانيكية (MEP)';
    } else {
      responsibleParty = isEn ? 'Site Execution Team' : 'فريق التنفيذ الميداني بالموقع';
    }
  }

  if (!timeframe) {
    if (isCompliant) {
      timeframe = isEn ? 'N/A' : 'لا يلزم';
    } else if (finding.severity === 'critical') {
      timeframe = isEn
        ? 'Immediate - Within 24 hours (Stop work on affected item pending rectification & re-inspection)'
        : 'فوري - خلال 24 ساعة (إيقاف العمل بالبند المتأثر لحين المعالجة وإعادة الفحص)';
    } else if (finding.severity === 'medium') {
      timeframe = isEn
        ? 'During ongoing works / within 48 hours prior to next stage'
        : 'أثناء سير العمل / خلال 48 ساعة قبل المرحلة اللاحقة';
    } else {
      timeframe = isEn
        ? 'During routine site finishing / prior to handover'
        : 'أثناء أعمال الضبط والإنهاء الروتينية قبل الاستلام';
    }
  }

  const updatedRectPlan = {
    ...finding.rectificationPlan,
    method:
      finding.rectificationPlan?.method ||
      (isCompliant
        ? isEn
          ? 'No rectification required — execution is sound and compliant.'
          : 'لا يلزم إجراء تصحيحي — التنفيذ سليم ومطابق.'
        : isEn
        ? 'Apply localized field adjustment and verify execution quality on site.'
        : 'إجراء الضبط الميداني الموضعي والتحقق من جودة التنفيذ في الموقع.'),
    materialsRequired: finding.rectificationPlan?.materialsRequired || [],
    steps: finding.rectificationPlan?.steps || [],
    responsibleParty,
    timeframe,
    priority,
  };

  let blueprintCategory = hasBlueprint ? finding.blueprintComparisonCategory : undefined;
  let blueprintDesignValue = hasBlueprint ? finding.blueprintDesignValue : undefined;
  if (hasBlueprint && !blueprintCategory) {
    if (finding.severity === 'critical') {
      blueprintCategory = 'double_violation';
    } else if (finding.severity === 'medium') {
      blueprintCategory = 'execution_variance';
    } else if (finding.severity === 'compliant') {
      blueprintCategory = 'match';
    }
  }
  if (hasBlueprint && !blueprintDesignValue) {
    blueprintDesignValue = isEn
      ? 'Requires field verification against the attached blueprint'
      : 'يتطلب تحققاً ميدانياً مقابل المخطط المرفق';
  }

  return {
    ...finding,
    id: cleanId,
    impactPoints,
    sbcCodeReference: isSbcNA ? (isEn ? 'N/A' : 'لا ينطبق') : rawSbcRef,
    clauseNumber: isSbcNA
      ? isEn
        ? 'N/A'
        : 'لا ينطبق'
      : finding.clauseNumber || clause?.clauseNumber || (isEn ? 'Applicable SBC Clause' : 'بند كود SBC المطبق'),
    isMandatory: finding.isMandatory !== undefined ? finding.isMandatory : Boolean(!isSbcNA && !isCompliant && (clause?.isMandatory ?? true)),
    fullClauseText:
      finding.fullClauseText ||
      (clause ? (isEn ? clause.officialTextEn : clause.officialTextAr) : '') ||
      '',
    highlightedClauseText:
      finding.highlightedClauseText ||
      (clause ? (isEn ? clause.highlightedKeyTextEn || clause.tolerancesEn : clause.highlightedKeyTextAr || clause.tolerancesAr) : '') ||
      '',
    tolerancesText:
      finding.tolerancesText ||
      (clause ? (isEn ? clause.tolerancesEn : clause.tolerancesAr) : '') ||
      (hasBlueprint
        ? isEn
          ? 'Per attached blueprint & applicable SBC'
          : 'وفق المخطط المرفق وكود SBC المطبق'
        : isEn
        ? 'Per field execution quality standards'
        : 'وفق معايير جودة التنفيذ الميداني'),
    measuredValue,
    limitValue,
    varianceText,
    measurementSource,
    reasonForCodeSelection,
    responsibleParty,
    timeframe,
    priority,
    rectificationPlan: updatedRectPlan,
    rectificationStatus: finding.rectificationStatus || (isCompliant ? 'approved' : 'pending'),
    inspectionMode: hasBlueprint ? 'code_and_blueprint' : 'code_only',
    blueprintDesignValue,
    blueprintComparisonCategory: blueprintCategory,
  };
}

/**
 * Enriches entire InspectionResult with dynamic per-finding compliance calculation
 */
export function enrichInspectionResultWithAccuracyStandards(
  result: import('../types').InspectionResult,
  hasBlueprint: boolean = false,
  language: 'ar' | 'en' = 'ar'
): import('../types').InspectionResult {
  if (!result) return result;

  const effectiveHasBlueprint = hasBlueprint || Boolean(result.blueprintComparison);
  const rawFindings = result.findings || [];
  const enrichedFindings = rawFindings.map((f, idx) =>
    enrichFindingWithAccuracyStandards(f, idx, effectiveHasBlueprint, language)
  );

  const critCount = enrichedFindings.filter((f) => f.severity === 'critical').length;
  const medCount = enrichedFindings.filter((f) => f.severity === 'medium').length;
  const minCount = enrichedFindings.filter((f) => f.severity === 'minor').length;

  const formulaData = calculateComplianceScoreAndEquation(
    critCount,
    medCount,
    minCount,
    language,
    enrichedFindings
  );

  const rawStatus = (result.summary?.overallStatus || '').trim();
  const rawLooksRejected =
    rawStatus.includes('مرفوض') ||
    rawStatus.includes('إيقاف') ||
    rawStatus.toLowerCase().includes('reject') ||
    rawStatus.toLowerCase().includes('stop');

  const resolvedStatus =
    critCount === 0 && medCount === 0 && minCount === 0
      ? language === 'en'
        ? formulaData.statusTextEn
        : formulaData.statusTextAr
      : critCount === 0 && rawLooksRejected
      ? language === 'en'
        ? formulaData.statusTextEn
        : formulaData.statusTextAr
      : rawStatus || (language === 'en' ? formulaData.statusTextEn : formulaData.statusTextAr);

  return {
    ...result,
    findings: enrichedFindings,
    summary: {
      ...result.summary,
      complianceScore: formulaData.score,
      overallStatus: resolvedStatus,
      criticalDefectsCount: critCount,
      mediumDefectsCount: medCount,
      minorDefectsCount: minCount,
      complianceFormula: formulaData.formulaBreakdown,
      inspectionMode: effectiveHasBlueprint ? 'code_and_blueprint' : 'code_only',
    },
    approvalDecision: result.approvalDecision
      ? {
          ...result.approvalDecision,
          canProceed: critCount > 0 ? false : true,
        }
      : {
          canProceed: critCount === 0,
          prerequisitesForApproval:
            critCount === 0 && medCount === 0 && minCount === 0
              ? language === 'en'
                ? 'Execution is sound and compliant — proceed with ongoing works.'
                : 'التنفيذ سليم ومطابق — يمكن استكمال الأعمال دون معوقات.'
              : language === 'en'
              ? 'Address documented field remarks and verify items requiring on-site measurement.'
              : 'معالجة الملاحظات الميدانية المرصودة واستكمال التحقق الميداني للنقاط المشار إليها.',
          inspectorNote:
            language === 'en'
              ? 'Maintain field execution quality and applicable Saudi Building Code (SBC) standards.'
              : 'المحافظة على جودة التنفيذ الميداني والالتزام ببنود كود البناء السعودي SBC عند انطباقها.',
        },
  };
}


