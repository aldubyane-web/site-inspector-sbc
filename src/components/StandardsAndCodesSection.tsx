import React, { useState } from 'react';

import { useI18n } from '../i18n';

export type StandardsSubTab = 'sbc' | 'american' | 'comparison';

interface StandardsAndCodesSectionProps {
  onOpenFullSbcExplorer?: (query?: string) => void;
  defaultSubTab?: StandardsSubTab;
}

export const StandardsAndCodesSection: React.FC<StandardsAndCodesSectionProps> = ({
  onOpenFullSbcExplorer,
  defaultSubTab = 'sbc',
}) => {
  const { language, dir } = useI18n();
  const [activeSubTab, setActiveSubTab] = useState<StandardsSubTab>(defaultSubTab);
  const [sbcSearchQuery, setSbcSearchQuery] = useState<string>('');

  // Comparison items data
  const comparisonItems = [
    {
      id: 'legal_status',
      titleAr: 'المرجعية النظامية والإلزامية',
      titleEn: 'Legal & Mandatory Status',
      category: 'الإطار الحاكم',
      sbcRequirementAr: 'إلزامي 100% ونظامي ورسمي بموجب مراسيم وأنظمة المملكة لكافة المنشآت والمباني دون استثناء.',
      sbcRequirementEn: '100% Mandatory and legally binding by Saudi regulations for all structures.',
      americanRequirementAr: 'مرجع فني عالمي شامل ومتكامل يُستخدم للاسترشاد والمقارنة الفنية والتحقق من الجودة.',
      americanRequirementEn: 'Global comprehensive technical benchmark for reference, comparison, and durability checks.',
      governingRuleAr: 'الكود السعودي SBC هو المرجع الحاكم والوحيد قانونياً وتنفيذياً داخل المملكة.',
      governingRuleEn: 'Saudi Code (SBC) is the solely governing and binding reference legally and on-site.',
    },
    {
      id: 'foundation_cover',
      titleAr: 'الغطاء الخرساني للأساسات (القواعد والميد)',
      titleEn: 'Concrete Cover for Foundations',
      category: 'الأعمال الإنشائية',
      sbcRequirementAr: '75 ملم كحد أدنى عند الصب المباشر على التربة، و 50 ملم عند وجود صبة نظافة وعزل مائي معتمد.',
      sbcRequirementEn: '75mm min when cast against earth, 50mm with blinding concrete & approved waterproofing.',
      americanRequirementAr: '75 ملم للصب على الأرض، 50 ملم للعناصر المعرضة للتربة أو العوامل الجوية.',
      americanRequirementEn: '75mm for earth contact, 50mm for weather-exposed concrete.',
      governingRuleAr: 'تطبيق اشتراطات SBC 304 إلزامية حاسمة لحماية حديد التسليح من كبريتات وأملاح التربة.',
      governingRuleEn: 'SBC 304 requirements are strictly governing to protect rebars from soil salts.',
    },
    {
      id: 'ties_confinement',
      titleAr: 'تكثيف كانات الأعمدة ومناطق العقد',
      titleEn: 'Column Ties Confinement & Joints',
      category: 'الأعمال الإنشائية',
      sbcRequirementAr: 'تكثيف إلزامي بمسافات لا تزيد عن 100 ملم أو 8 أضعاف قطر السيخ في الثلثين العلوي والسفلي للعمود.',
      sbcRequirementEn: 'Mandatory confinement spacing <= 100mm or 8x bar diameter at top & bottom column zones.',
      americanRequirementAr: 'اشتراطات تكثيف متقدمة لضبط القص ومقاومة الأحمال الجانبية والزلازل وحصر القلب الخرساني.',
      americanRequirementEn: 'Advanced confinement criteria for shear, lateral seismic loads, and core containment.',
      governingRuleAr: 'اشتراط SBC 304 ملزم في جميع الاستلامات الميدانية لضمان أمان الهيكل المقاوم للأحمال.',
      governingRuleEn: 'SBC 304 is mandatory in all site handovers to ensure structural frame safety.',
    },
    {
      id: 'hot_weather_curing',
      titleAr: 'معالجة الخرسانة في الأجواء الحارة (Curing)',
      titleEn: 'Hot-Weather Concrete Curing',
      category: 'ضبط الجودة',
      sbcRequirementAr: 'معالجة رطبة مستمرة لا تقل عن 7 أيام متواصلة (10 أيام للإسمنت البوزولاني)، وحرارة صب قصوى 35°م.',
      sbcRequirementEn: 'Continuous wet curing for min 7 days (10 days for pozzolanic), max placing temp 35°C.',
      americanRequirementAr: 'معالجة رطبة مع استخدام أغطية محكمة ومثبطات تبخر سريعة لمنع الشروخ اللدنة.',
      americanRequirementEn: 'Moist curing with tight covers and evaporation retarders to mitigate plastic cracking.',
      governingRuleAr: 'معايير SBC مصممة خصيصاً لمناخ المملكة الحار والجاف وهي الحاكمة في الموقع.',
      governingRuleEn: 'SBC standards are tailored specifically for the harsh climate and are fully governing.',
    },
    {
      id: 'expansion_joints',
      titleAr: 'فواصل التمدد والهبوط الإنشائية',
      titleEn: 'Expansion & Settlement Joints',
      category: 'السلامة الإنشائية',
      sbcRequirementAr: 'فواصل كل 30 إلى 40 متراً للمباني الخرسانية، مع ضرورة الفصل التام عند تباين الارتفاعات أو نوع التربة.',
      sbcRequirementEn: 'Joints every 30 to 40 meters for concrete buildings, with full separation at height/soil changes.',
      americanRequirementAr: 'حسابات تفصيلية للمسافات البينية وفق الإجهادات الحرارية والمساحة الإجمالية للمبنى.',
      americanRequirementEn: 'Detailed interval calculations based on thermal stresses and total building geometry.',
      governingRuleAr: 'اعتماد محاور وفواصل SBC لحماية الهيكل الخرساني من التشققات الإنشائية الناتجة عن الحرارة.',
      governingRuleEn: 'SBC joint intervals are mandatory to safeguard the structure against thermal cracks.',
    },
    {
      id: 'wc_ratio',
      titleAr: 'نسبة ماء الخلط إلى الإسمنت (W/C Ratio)',
      titleEn: 'Water-Cement Ratio (W/C)',
      category: 'المواد والاختبارات',
      sbcRequirementAr: 'أقصى نسبة مسموحة 0.40 - 0.45 للبيئات القاسية لضمان النفاذية المتدنية ومقاومة التآكل.',
      sbcRequirementEn: 'Maximum 0.40 - 0.45 for severe exposure to ensure low permeability and corrosion resistance.',
      americanRequirementAr: 'تحديد النسب بين 0.40 و 0.50 حسب فئات التعرض ومقاومة الضغط المطلوبة.',
      americanRequirementEn: 'Ratios from 0.40 to 0.50 based on exposure categories and design strength.',
      governingRuleAr: 'التقيد بحدود SBC 302 / 304 إلزامي في الخلطات الخرسانية المعتمدة بالمشروع.',
      governingRuleEn: 'Strict adherence to SBC 302 / 304 limits is mandatory for all site concrete batches.',
    },
  ];

  return (
    <div className="flex-1 flex flex-col h-full bg-[#080d1a] overflow-hidden text-slate-100">
      {/* 🧭 Top 3-Item Tab Navigation (تكبير الأيقونات والخطوط والمسافات للجوال) */}
      <div className="p-3 sm:p-4 bg-[#0d1428] border-b border-slate-800 shrink-0">
        <div className="text-[11px] sm:text-xs font-bold text-amber-400 mb-2.5 flex items-center gap-1.5">
          
          <span>{language === 'ar' ? 'قسم المعايير والكودات الهندسية' : 'Engineering Standards & Codes'}</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {/* 1. الكود السعودي SBC */}
          <button
            type="button"
            onClick={() => setActiveSubTab('sbc')}
            className={`py-3 px-2 sm:px-3 rounded-2xl flex flex-col items-center justify-center text-center gap-1.5 transition-all cursor-pointer min-h-[58px] ${
              activeSubTab === 'sbc'
                ? 'bg-gradient-to-b from-amber-500 to-amber-600 text-slate-950 font-black shadow-lg shadow-amber-500/25 ring-2 ring-amber-300'
                : 'bg-slate-900/90 text-slate-300 hover:bg-slate-800/90 hover:text-white border border-slate-800'
            }`}
          >
            
            <span className="text-xs sm:text-sm font-black leading-tight">
              {language === 'ar' ? 'الكود السعودي SBC' : 'Saudi Code SBC'}
            </span>
            <span className={`text-[10px] sm:text-[11px] font-semibold leading-none ${activeSubTab === 'sbc' ? 'text-slate-900' : 'text-amber-400/90'}`}>
              {language === 'ar' ? 'الأساسي والإلزامي' : 'Mandatory Base'}
            </span>
          </button>

          {/* 2. الكود الأمريكي */}
          <button
            type="button"
            onClick={() => setActiveSubTab('american')}
            className={`py-3 px-2 sm:px-3 rounded-2xl flex flex-col items-center justify-center text-center gap-1.5 transition-all cursor-pointer min-h-[58px] ${
              activeSubTab === 'american'
                ? 'bg-gradient-to-b from-sky-500 to-blue-600 text-white font-black shadow-lg shadow-sky-500/25 ring-2 ring-sky-300'
                : 'bg-slate-900/90 text-slate-300 hover:bg-slate-800/90 hover:text-white border border-slate-800'
            }`}
          >
            
            <span className="text-xs sm:text-sm font-black leading-tight">
              {language === 'ar' ? 'الكود الأمريكي' : 'American Code'}
            </span>
            <span className={`text-[10px] sm:text-[11px] font-semibold leading-none ${activeSubTab === 'american' ? 'text-sky-100' : 'text-sky-400/90'}`}>
              {language === 'ar' ? 'مرجع فني عالمي' : 'Global Reference'}
            </span>
          </button>

          {/* 3. مقارنة المعايير */}
          <button
            type="button"
            onClick={() => setActiveSubTab('comparison')}
            className={`py-3 px-2 sm:px-3 rounded-2xl flex flex-col items-center justify-center text-center gap-1.5 transition-all cursor-pointer min-h-[58px] ${
              activeSubTab === 'comparison'
                ? 'bg-gradient-to-b from-emerald-500 to-teal-600 text-slate-950 font-black shadow-lg shadow-emerald-500/25 ring-2 ring-emerald-300'
                : 'bg-slate-900/90 text-slate-300 hover:bg-slate-800/90 hover:text-white border border-slate-800'
            }`}
          >
            
            <span className="text-xs sm:text-sm font-black leading-tight">
              {language === 'ar' ? 'مقارنة المعايير' : 'Code Comparison'}
            </span>
            <span className={`text-[10px] sm:text-[11px] font-semibold leading-none ${activeSubTab === 'comparison' ? 'text-slate-900' : 'text-emerald-400/90'}`}>
              {language === 'ar' ? 'المرجع الحاكم' : 'Governing Rule'}
            </span>
          </button>
        </div>
      </div>

      {/* 🏷️ شريط التوضيح الأساسي الدائم في أعلى الصفحة */}
      <div className="p-3 sm:p-4 bg-[#0a1122] border-b border-slate-800/80 shrink-0">
        <div className="space-y-2 text-xs sm:text-sm">
          <div className="flex items-start gap-2.5">
            <div className="w-5 h-5 rounded-md bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 mt-0.5 font-bold">
              ✓
            </div>
            <div>
              <span className="font-black text-amber-300">
                {language === 'ar' ? 'الكود السعودي SBC: ' : 'Saudi Code SBC: '}
              </span>
              <span className="text-slate-200 font-medium">
                {language === 'ar'
                  ? 'المعيار الرسمي والإلزامي المعتمد في المملكة'
                  : 'The official and legally binding standard approved in the Kingdom of Saudi Arabia.'}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <div className="w-5 h-5 rounded-md bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0 mt-0.5 font-bold">
              
 </div>
            <div>
              <span className="font-black text-sky-300">
                {language === 'ar' ? 'الكود الأمريكي: ' : 'American Code: '}
              </span>
              <span className="text-slate-300 font-medium">
                {language === 'ar'
                  ? 'مرجع فني عالمي شامل ومتكامل — يُستخدم للاسترشاد والمقارنة والتحقق من مستوى الجودة والمتانة، وليس بديلاً عن الكود السعودي'
                  : 'A comprehensive global technical benchmark used for guidance, comparison, and verifying quality & durability — not a substitute for the Saudi Code.'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 📜 Content Body (قابل للتمرير بسلاسة على الجوال) */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
        {/* ========================================================================= */}
        {/* 1️⃣ TAB 1: الكود السعودي SBC — المعيار الأساسي والإلزامي */}
        {/* ========================================================================= */}
        {activeSubTab === 'sbc' && (
          <div className="space-y-5 animate-in fade-in duration-200">
            {/* بطاقة العنوان والصفة الإلزامية */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-amber-950/40 via-[#131b2e] to-slate-900 border border-amber-500/40 shadow-lg space-y-3">
              <div className="flex items-center gap-3">
                
                <div>
                  <h4 className="text-base sm:text-lg font-black text-white font-serif">
                    {language === 'ar' ? 'كود البناء السعودي (SBC)' : 'Saudi Building Code (SBC)'}
                  </h4>
                  <p className="text-xs sm:text-sm font-bold text-amber-300">
                    {language === 'ar'
                      ? 'المعيار الرسمي والإلزامي المعتمد في المملكة العربية السعودية'
                      : 'The Official and Binding Reference for All Construction in KSA'}
                  </p>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed pt-1 border-t border-slate-800/80">
                {language === 'ar'
                  ? 'يُعد كود البناء السعودي المرجع الهندسي والقانوني الوحيد الحاكم لكافة أعمال التصميم، والتنفيذ، والإشراف، والفحص الميداني، وإصدار شهادات الإشغال. جميع التقارير والمطابقات الصادرة من مراقب الموقع الهندسي ملزمة بالتقيد الصارم ببنوده دون أي استثناء.'
                  : 'The Saudi Building Code is the sole statutory engineering reference governing design, execution, supervision, on-site inspection, and occupancy certification. All compliance verifications strictly adhere to its provisions.'}
              </p>
            </div>

            {/* 🔍 حقل البحث السريع في بنود كود البناء السعودي */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-[#0d162b] to-[#080d19] border border-amber-500/40 space-y-3 shadow-md">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-amber-400 font-bold text-xs sm:text-sm">
                  
                  <span>{language === 'ar' ? 'البحث السريع في بنود كود SBC:' : 'Quick SBC Clause Search:'}</span>
                </div>
                <span className="text-[10px] font-bold text-amber-300 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30">
                  {language === 'ar' ? 'وصول فوري' : 'Instant'}
                </span>
              </div>

              <div className="relative">
                
                <input
                  type="text"
                  value={sbcSearchQuery}
                  onChange={(e) => setSbcSearchQuery(e.target.value)}
                  placeholder={
                    language === 'ar'
                      ? 'اكتب رقم البند أو الكلمة (20.6.1.3، كانات، غطاء، هبوط، 304)...'
                      : 'Type clause number or keyword (20.6.1.3, ties, cover)...'
                  }
                  className="w-full bg-[#060a14] border border-slate-700 focus:border-amber-400 text-white text-xs sm:text-sm rounded-xl ps-10 pe-10 py-2.5 shadow-inner focus:outline-none placeholder:text-slate-500"
                />
                {sbcSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setSbcSearchQuery('')}
                    className="absolute end-2.5 top-2.5 p-0.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
                  >
                    <span className="text-base leading-none font-bold">×</span>
                  </button>
                )}
              </div>

              {/* Quick shortcut tags */}
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {[
                  { label: '20.6.1.3 (الغطاء)', query: '20.6.1.3' },
                  { label: '25.7.2 (الكانات)', query: '25.7.2' },
                  { label: '26.11 (الكيورينج)', query: '26.11' },
                  { label: '5.3 (حرارة 32°م)', query: '5.3' },
                  { label: '6.1 (الهبوط Slump)', query: '6.1' },
                ].map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSbcSearchQuery(preset.query);
                      if (onOpenFullSbcExplorer) {
                        onOpenFullSbcExplorer(preset.query);
                      }
                    }}
                    className="text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-900 text-slate-300 hover:text-amber-300 hover:bg-slate-800 border border-slate-800 transition-all cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {sbcSearchQuery && onOpenFullSbcExplorer && (
                <button
                  type="button"
                  onClick={() => onOpenFullSbcExplorer(sbcSearchQuery)}
                  className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow"
                >
                  
                  <span>
                    {language === 'ar'
                      ? `فتح نتائج البحث عن "${sbcSearchQuery}" في مستكشف الكود`
                      : `View search results for "${sbcSearchQuery}" in SBC Explorer`}
                  </span>
                  
                </button>
              )}
            </div>

            {/* الأكواد الميدانية الأساسية المعتمدة */}
            <div className="space-y-3">
              <h5 className="text-xs sm:text-sm font-black text-amber-400 uppercase tracking-wider flex items-center gap-2">
                
                <span>{language === 'ar' ? 'الأكواد التخصصية الحاكمة لأعمال الموقع:' : 'Governing Specialized Codes:'}</span>
              </h5>

              <div className="grid grid-cols-1 gap-2.5">
                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs sm:text-sm font-black text-amber-300">SBC 304</span>
                    <span className="text-[11px] text-emerald-400 font-bold">{language === 'ar' ? 'إلزامي للموقع' : 'Site Mandatory'}</span>
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-white">
                    {language === 'ar' ? 'كود المنشآت الخرسانية' : 'Concrete Structures Code'}
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-400">
                    {language === 'ar'
                      ? 'اشتراطات حديد التسليح، الأغطية الخرسانية، مسافات وتكثيف الكانات، صب ومعالجة الخرسانة وفواصل الصب.'
                      : 'Requirements for rebar, concrete covers, tie confinement spacing, placement, curing, and joints.'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs sm:text-sm font-black text-amber-300">SBC 302</span>
                    <span className="text-[11px] text-emerald-400 font-bold">{language === 'ar' ? 'إلزامي للموقع' : 'Site Mandatory'}</span>
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-white">
                    {language === 'ar' ? 'كود اختبارات ومواد البناء' : 'Construction Materials & Testing'}
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-400">
                    {language === 'ar'
                      ? 'مواصفات قبول الإسمنت والركام والمياه، ونسب الخلط، واختبارات كسر المكعبات (Slump & Compressive Test).'
                      : 'Specifications for cement, aggregate, water, mix ratios, slump, and compressive cylinder/cube tests.'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs sm:text-sm font-black text-amber-300">SBC 303</span>
                    <span className="text-[11px] text-emerald-400 font-bold">{language === 'ar' ? 'إلزامي للموقع' : 'Site Mandatory'}</span>
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-white">
                    {language === 'ar' ? 'كود التربة والأساسات' : 'Soil & Foundations Code'}
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-400">
                    {language === 'ar'
                      ? 'قدرة تحمل التربة، طبقات الإحلال، منسوب التأسيس، اختبارات الدمك الميداني، والعزل ضد المياه الجوفية.'
                      : 'Soil bearing capacity, replacement layers, compaction testing, and foundation waterproofing.'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs sm:text-sm font-black text-amber-300">SBC 201 & SBC 801</span>
                    <span className="text-[11px] text-emerald-400 font-bold">{language === 'ar' ? 'إلزامي عام' : 'General Mandatory'}</span>
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-white">
                    {language === 'ar' ? 'الاشتراطات المعمارية والسلامة ومكافحة الحريق' : 'General Architecture & Fire Protection'}
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-400">
                    {language === 'ar'
                      ? 'مخارج الطوارئ، مسارات الإخلاء، فواصل الحريق، متطلبات الإشغال، والوصول الشامل لذوي الإعاقة.'
                      : 'Emergency egress, fire separations, occupancy categories, and universal accessibility.'}
                  </p>
                </div>
              </div>
            </div>

            {/* زر الانتقال لمستكشف بنود الكود الكامل إن رغب */}
            {onOpenFullSbcExplorer && (
              <button
                type="button"
                onClick={() => onOpenFullSbcExplorer(sbcSearchQuery || undefined)}
                className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                
                <span>{language === 'ar' ? 'فتح مستكشف بنود كود البناء السعودي الكامل' : 'Open Full SBC Code Explorer'}</span>
                
              </button>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* 2️⃣ TAB 2: الكود الأمريكي — صفحة واحدة واضحة ككل دون تقسيم */}
        {/* ========================================================================= */}
        {activeSubTab === 'american' && (
          <div className="space-y-5 animate-in fade-in duration-200">
            {/* بطاقة الرؤية العامة للكود الأمريكي ككل */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-sky-950/40 via-[#0d162a] to-slate-900 border border-sky-500/40 shadow-lg space-y-3">
              <div className="flex items-center gap-3">
                
                <div>
                  <h4 className="text-base sm:text-lg font-black text-white font-serif">
                    {language === 'ar' ? 'الكود الأمريكي' : 'American Building Code'}
                  </h4>
                  <p className="text-xs sm:text-sm font-bold text-sky-300">
                    {language === 'ar'
                      ? 'مرجع فني عالمي شامل ومتكامل'
                      : 'Global Comprehensive Technical Benchmark'}
                  </p>
                </div>
              </div>

              {/* التأكيد الحاسم المطلوب بنص المستخدم */}
              <div className="p-3.5 rounded-xl bg-sky-950/70 border border-sky-500/30 text-xs sm:text-sm text-sky-100 leading-relaxed font-semibold">
                {language === 'ar'
                  ? 'توضيح هندسي معتمد: يُستخدم الكود الأمريكي للاسترشاد والمقارنة والتحقق من مستوى الجودة والمتانة، وليس بديلاً عن الكود السعودي.'
                  : 'Engineering Notice: The American Code is utilized for guidance, comparative review, and verifying quality & durability — never as a substitute for the Saudi Building Code.'}
              </div>
            </div>

            {/* صفحة واحدة واضحة وشاملة للكود الأمريكي ككل */}
            <div className="space-y-4">
              <h5 className="text-xs sm:text-sm font-black text-sky-400 uppercase tracking-wider flex items-center gap-2">
                
                <span>{language === 'ar' ? 'الأبعاد الهندسية للمرجع الأمريكي كمنظومة موحدة:' : 'Core Dimensions of the Unified American Benchmark:'}</span>
              </h5>

              {/* بطاقة 1: مرجعية المتانة العالمية */}
              <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-sky-300 font-bold text-xs sm:text-sm">
                  
                  <span>{language === 'ar' ? 'معايير المتانة والسلامة الإنشائية العالمية' : 'Global Structural Durability & Safety'}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {language === 'ar'
                    ? 'يمثل المرجع الأمريكي حصيلة دراسات تجريبية موثقة لسلوك المنشآت الخرسانية والمعدنية تحت مختلف الحمولات، ويُعتمد عليه كمرجع استرشادي لتأكيد معاملات الأمان وسلوك المنشأ في الأحوال الحرجة.'
                    : 'Represents verified empirical research on concrete and steel structural behavior under diverse loading scenarios, serving as an authoritative benchmark for safety factors.'}
                </p>
              </div>

              {/* بطاقة 2: جودة المواد واختبارات الجودة */}
              <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-sky-300 font-bold text-xs sm:text-sm">
                  
                  <span>{language === 'ar' ? 'بروتوكولات فحص المواد وضبط الجودة الميدانية' : 'Material Quality Assurance & Field Testing'}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {language === 'ar'
                    ? 'يتضمن المرجع معايير دقيقة لمواصفات وتجارب المواد (حديد التسليح عالي المقاومة، ركام الخرسانة، مضافات السيليكا فيوم ومؤخرات الشك)، وتُستعرض لمعايرة الجودة ومطابقة العينات الموردة للموقع.'
                    : 'Provides testing protocols for high-strength rebars, aggregates, silica fume admixtures, and retarders, referenced for calibration and sample verification.'}
                </p>
              </div>

              {/* بطاقة 3: كيفية الاستفادة منه في موقع العمل */}
              <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-sky-300 font-bold text-xs sm:text-sm">
                  
                  <span>{language === 'ar' ? 'الاستخدام الهندسي المعتمد في منظومة المراقبة' : 'Approved Application in Site Monitoring'}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {language === 'ar'
                    ? 'يستند مهندس الموقع للمرجع الأمريكي للمقارنة المنهجية والتأكد من أن الأساليب التنفيذية المتبعة تحقق أعلى درجات الجودة العالمية، مع بقاء الالتزام التام بكود SBC كشرط حاكم لا يقبل التجاوز.'
                    : 'The supervising engineer references it to confirm execution achieves top international benchmarks, while strictly upholding the Saudi Code as the ultimate non-negotiable legal criterion.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 3️⃣ TAB 3: مقارنة المعايير — جدول مبسط والمرجع الحاكم في جميع الحالات */}
        {/* ========================================================================= */}
        {activeSubTab === 'comparison' && (
          <div className="space-y-5 animate-in fade-in duration-200">
            {/* بطاقة التأكيد الحاكم */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-950/40 via-[#0d201a] to-slate-900 border border-emerald-500/50 shadow-lg space-y-3">
              <div className="flex items-center gap-3">
                
                <div>
                  <h4 className="text-base sm:text-lg font-black text-white font-serif">
                    {language === 'ar' ? 'مقارنة المعايير الهندسية' : 'Engineering Code Comparison'}
                  </h4>
                  <p className="text-xs sm:text-sm font-bold text-emerald-300">
                    {language === 'ar'
                      ? 'مقارنة أهم المتطلبات مع التأكيد على مرجعية الكود السعودي'
                      : 'Key Requirements Comparison with SBC as Governing Authority'}
                  </p>
                </div>
              </div>

              {/* التنبيه الحاسم المطلوب بنص المستخدم */}
              <div className="p-3.5 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs sm:text-sm text-amber-200 leading-relaxed font-bold flex items-start gap-2.5">
                
                <div>
                  {language === 'ar'
                    ? 'تأكيد حاسم: الكود السعودي (SBC) هو المرجع الحاكم في جميع الحالات داخل المملكة العربية السعودية، والمقارنة أدناه للاسترشاد الهندسي ورفع جودة التنفيذ فقط.'
                    : 'Critical Rule: The Saudi Building Code (SBC) is the absolute governing reference in all cases. The comparison below is solely for technical guidance and quality benchmarking.'}
                </div>
              </div>
            </div>

            {/* بطاقات المقارنة المبسطة والواضحة للجوال والكمبيوتر دون تداخل */}
            <div className="space-y-4">
              {comparisonItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition-all space-y-3.5"
                >
                  {/* رأس بند المقارنة */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-400 text-xs font-black flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <h6 className="text-xs sm:text-sm font-black text-white">
                        {language === 'ar' ? item.titleAr : item.titleEn}
                      </h6>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400 px-2 py-0.5 rounded bg-slate-800 shrink-0">
                      {item.category}
                    </span>
                  </div>

                  {/* عمود الكود السعودي vs الكود الأمريكي */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                    {/* الكود السعودي SBC */}
                    <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/30 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-amber-400 font-black text-xs">
                        
                        <span>{language === 'ar' ? 'الكود السعودي SBC (الأساسي والإلزامي)' : 'Saudi Code SBC (Mandatory)'}</span>
                      </div>
                      <p className="text-slate-200 leading-relaxed font-medium">
                        {language === 'ar' ? item.sbcRequirementAr : item.sbcRequirementEn}
                      </p>
                    </div>

                    {/* الكود الأمريكي */}
                    <div className="p-3 rounded-xl bg-sky-950/20 border border-sky-500/30 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-sky-400 font-black text-xs">
                        
                        <span>{language === 'ar' ? 'الكود الأمريكي (مرجع فني شامل)' : 'American Code (Reference)'}</span>
                      </div>
                      <p className="text-slate-300 leading-relaxed font-medium">
                        {language === 'ar' ? item.americanRequirementAr : item.americanRequirementEn}
                      </p>
                    </div>
                  </div>

                  {/* المرجع الحاكم في هذا البند */}
                  <div className="p-2.5 rounded-xl bg-[#0b1526] border border-emerald-500/40 flex items-start gap-2 text-xs sm:text-sm">
                    
                    <div className="text-emerald-200 font-semibold leading-relaxed">
                      <span className="font-black text-emerald-400">
                        {language === 'ar' ? 'الحكم الهندسي المعتمد: ' : 'Governing Decision: '}
                      </span>
                      {language === 'ar' ? item.governingRuleAr : item.governingRuleEn}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ملخص ختامي تنفيذي */}
            <div className="p-4 rounded-xl bg-[#09101f] border border-slate-800 text-center space-y-1 text-xs text-slate-400">
              <div className="font-bold text-slate-300">
                {language === 'ar'
                  ? 'منظومة مراقب الموقع الهندسي — التزام كامل بكود البناء السعودي SBC'
                  : 'Engineering Site Monitor — Strict SBC Adherence'}
              </div>
              <p>
                {language === 'ar'
                  ? 'تم إعداد هذه المقارنة لتمكين المهندس من الفهم والمقارنة المهنية الشاملة دون الإخلال بإلزامية المعيار الوطني.'
                  : 'Prepared for comprehensive technical comparison while strictly preserving the mandatory national standard.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
