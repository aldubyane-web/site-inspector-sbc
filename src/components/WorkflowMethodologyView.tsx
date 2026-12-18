import React from 'react';
import { useI18n } from '../i18n';

interface WorkflowMethodologyViewProps {
  onStartInspection?: () => void;
  onOpenAbout?: () => void;
}

export const WorkflowMethodologyView: React.FC<WorkflowMethodologyViewProps> = ({
  onStartInspection,
  onOpenAbout,
}) => {
  const { language, dir } = useI18n();

  const steps = [
    {
      stepNumber: '01',
      badgeColor: 'from-amber-500 to-orange-600',
      textColor: 'text-amber-400',
      titleAr: '1. التوثيق الميداني والتقاط العينات الإنشائية',
      titleEn: '1. Field Capture & Site Documentation',
      descAr: 'التقاط صور رقمية عالية الدقة لعناصر الموقع (أعمدة، كمرات، قواعد، لبشة، شدات، عزل) مباشرة عبر الكاميرا الميدانية أو رفع الصور الهندسية عالية النقاء.',
      descEn: 'Capture high-definition digital imagery of site elements (columns, beams, footings, formwork, insulation) via field camera or file upload.',
      roleAr: 'المسؤول: المهندس المراقب الميداني (م. أحمد هليل الذبياني)',
      roleEn: 'Responsible: Supervising Field Engineer (Eng. Ahmed Hulaiel Al-Dubyane)',
      tagsAr: ['كاميرا موقع', 'دقة بكسل عالية', 'تحديد الإحداثيات'],
      tagsEn: ['Site Camera', 'High-res Pixels', 'Geo-tagging'],
    },
    {
      stepNumber: '02',
      badgeColor: 'from-sky-500 to-blue-600',
      textColor: 'text-sky-400',
      titleAr: '2. التحليل بالرؤية الحاسوبية والذكاء الاصطناعي',
      titleEn: '2. AI Computer Vision & Structural Analytics',
      descAr: 'معالجة الصورة عبر نماذج رؤية هندسية متخصصة لاستخراج العناصر الإنشائية بدقة مليمترية، وتحديد أقطار أسياخ التسليح، تباعد الكانات، وتحديد أي تعشيش أو شروخ صب.',
      descEn: 'Process photos using specialized structural vision models to measure rebar diameters, tie spacing, concrete cover, and detect honeycombing.',
      roleAr: 'المسؤول: محرك الذكاء الاصطناعي لكود البناء السعودي (SBC Vision)',
      roleEn: 'Responsible: SBC AI Vision Engine',
      tagsAr: ['أقطار الأسياخ', 'سمك الغطاء الخرساني', 'كشف التعشيش'],
      tagsEn: ['Rebar Diameter', 'Concrete Cover', 'Honeycombing'],
    },
    {
      stepNumber: '03',
      badgeColor: 'from-purple-500 to-indigo-600',
      textColor: 'text-purple-400',
      titleAr: '3. المطابقة الصارمة مع كود البناء السعودي SBC',
      titleEn: '3. Strict Saudi Building Code (SBC) Audit',
      descAr: 'مقارنة القياسات الميدانية تلقائياً مع بنود الكود الإلزامي (SBC 304 للخرسانة، SBC 302 للتربة والأساسات، SBC 201 العام) وتحديد هوامش التفاوت المسموحة ونسب الانحراف.',
      descEn: 'Automatically cross-reference site measurements against mandatory SBC standards (SBC 304, SBC 302, SBC 201) to verify code tolerances.',
      roleAr: 'المرجعية: اللجنة الوطنية لكود البناء السعودي (SBC)',
      roleEn: 'Reference: Saudi Building Code National Committee (SBC)',
      tagsAr: ['SBC 304', 'SBC 302', 'اشتراطات بلدي'],
      tagsEn: ['SBC 304', 'SBC 302', 'Balady Standards'],
    },
    {
      stepNumber: '04',
      badgeColor: 'from-pink-500 to-rose-600',
      textColor: 'text-pink-400',
      titleAr: '4. المقارنة الآلية مع المخطط التنفيذي (As-Built / IFC)',
      titleEn: '4. Blueprint & Shop Drawing Cross-Check',
      descAr: 'مطابقة العناصر المنفذة على أرض الواقع مع لوحات ومخططات التسليح المعتمدة إنشائياً لكشف أي أسياخ ناقصة أو تعديل غير مصرح به في مسافات التكثيف.',
      descEn: 'Compare real-world installation against approved shop drawings to identify missing bars, misaligned axes, or altered spacing.',
      roleAr: 'المسؤول: المطابقة الهندسية للمخططات التنفيذية المعتمدة',
      roleEn: 'Supervised by: Approved Structural Shop Drawings Audit',
      tagsAr: ['مخطط إنشائي', 'مقارنة تراكبية', 'كشف النواقص'],
      tagsEn: ['Structural CAD', 'Overlay Match', 'Variance Check'],
    },
    {
      stepNumber: '05',
      badgeColor: 'from-amber-600 to-red-600',
      textColor: 'text-amber-400',
      titleAr: '5. تصنيف العيوب وتوليد خطة المعالجة الهندسية',
      titleEn: '5. Defect Severity & Rectification Protocol',
      descAr: 'تصنيف الملاحظات وفق درجة الخطورة (حرج، متوسط، منخفض) واقتراح خطة معالجة فورية تحدد الطريقة الهندسية، المواد المعتمدة، والإطار الزمني الملزم قبل الصب.',
      descEn: 'Classify issues (critical, medium, low) and generate immediate repair methodology, specifying approved materials and execution timeline.',
      roleAr: 'المسؤول: المهندس المراقب المشرف (م. أحمد هليل الذبياني)',
      roleEn: 'Responsible: Supervising Engineer (Eng. Ahmed Hulaiel Al-Dubyane)',
      tagsAr: ['خطة تصحيح', 'مونة غير منكمشة', 'إطار زمني ملزم'],
      tagsEn: ['Repair Plan', 'Non-shrink Grout', 'Mandatory SLA'],
    },
    {
      stepNumber: '06',
      badgeColor: 'from-emerald-500 to-teal-600',
      textColor: 'text-emerald-400',
      titleAr: '6. التوثيق والاعتماد الرقمي الرسمي المعتمد',
      titleEn: '6. Certified Digital Engineering Verification',
      descAr: 'توثيق المحضر الفني بالاعتماد والتوقيع الرقمي للمهندس المراقب (م. أحمد هليل الذبياني) ومطابقة اشتراطات كود البناء السعودي SBC لضمان المسؤولية المهنية والنظامية.',
      descEn: 'Affix secure digital engineering sign-offs by Supervising Engineer Ahmed Hulaiel Al-Dubyane and SBC compliance validation.',
      roleAr: 'الاعتماد: المهندس المراقب المشرف • كود البناء السعودي SBC',
      roleEn: 'Certification: Supervising Engineer • Saudi Building Code SBC',
      tagsAr: ['توقيع حي', 'رقم الترخيص المهني', 'إثبات المسؤولية'],
      tagsEn: ['Live Signature', 'License Number', 'Legal Proof'],
    },
    {
      stepNumber: '07',
      badgeColor: 'from-cyan-500 to-blue-700',
      textColor: 'text-cyan-400',
      titleAr: '7. إصدار التقرير الرسمي وإشعارات عدم المطابقة (NCR)',
      titleEn: '7. Official Certified PDF & Formal Notifications',
      descAr: 'تصدير تقرير فني رسمي بصيغة PDF معتمدة متضمناً شعار كود البناء السعودي، باركود التحقق، الهيدر الرسمي الموحد، وإشعارات عدم المطابقة (NCR) ومراسلات واتساب وإيميل بضغطة زر.',
      descEn: 'Export official stamped PDF report with QR code and automated generation of Non-Conformance Reports (NCR), WhatsApp, and email memos.',
      roleAr: 'الموقع: المدينة المنورة — منصة مراقب الموقع الهندسي (كود SBC)',
      roleEn: 'Location: Al Madinah Al Munawwarah — Site Inspector Platform',
      tagsAr: ['تقرير PDF معتمد', 'رمز التحقق QR', 'خطاب NCR رسمي'],
      tagsEn: ['Official PDF', 'QR Verification', 'NCR Letter'],
    },
  ];

  return (
    <div dir={dir} className="space-y-10 animate-fade-in pb-12">
      {/* Header Banner */}
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#0a1224] via-[#0d1830] to-[#070b14] border border-slate-800 shadow-2xl p-8 sm:p-12">
        <div className="absolute top-0 right-0 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none -z-0" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -z-0" />

        <div className="relative z-10 max-w-4xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-300 text-xs font-bold">
            <span>{language === 'ar' ? 'دليل ومنهجية التشغيل الهندسي' : 'Engineering Operational Manual & Methodology'}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white font-serif leading-tight">
            {language === 'ar' ? (
              <>
                آلية العمل ودورة الفحص الميداني — <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-300 bg-clip-text text-transparent">كود البناء السعودي SBC</span>
              </>
            ) : (
              <>
                Operational Workflow & Inspection Lifecycle — <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-300 bg-clip-text text-transparent">Saudi Building Code (SBC)</span>
              </>
            )}
          </h1>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-3xl">
            {language === 'ar'
              ? 'تتبع منظومة الفحص الميداني بروتوكولاً هندسياً صارماً مكوّناً من 7 مراحل متتالية؛ يضمن تحويل المشاهدات الموقعية إلى قرارات هندسية فورية مدعومة بالبيانات الدقيقة وكود البناء السعودي SBC، بإشراف المهندس المراقب م. أحمد هليل الذبياني في المدينة المنورة ومشاريع المملكة.'
              : 'Our site inspection follows a rigorous 7-stage engineering protocol, converting field observations into immediate, data-backed decisions governed by the Saudi Building Code (SBC), led by Supervising Engineer Ahmed Hulaiel Al-Dubyane.'}
          </p>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="p-3 rounded-2xl bg-[#091122]/80 border border-slate-800 text-center">
              <span className="text-amber-400 font-black text-xl sm:text-2xl block">7 خطوات</span>
              <span className="text-slate-400 text-xs">{language === 'ar' ? 'دورة فحص متكاملة' : 'Complete Lifecycle'}</span>
            </div>
            <div className="p-3 rounded-2xl bg-[#091122]/80 border border-slate-800 text-center">
              <span className="text-sky-400 font-black text-xl sm:text-2xl block">SBC 304</span>
              <span className="text-slate-400 text-xs">{language === 'ar' ? 'مطابقة الكود الإنشائي' : 'Structural Code Audit'}</span>
            </div>
            <div className="p-3 rounded-2xl bg-[#091122]/80 border border-slate-800 text-center">
              <span className="text-emerald-400 font-black text-xl sm:text-2xl block">رقمي معتمد</span>
              <span className="text-slate-400 text-xs">{language === 'ar' ? 'توثيق رسمي موثق' : 'Certified Sign-off'}</span>
            </div>
            <div className="p-3 rounded-2xl bg-[#091122]/80 border border-slate-800 text-center">
              <span className="text-purple-400 font-black text-xl sm:text-2xl block">فوري (SLA)</span>
              <span className="text-slate-400 text-xs">{language === 'ar' ? 'تقارير PDF و NCR' : 'Instant PDF & NCR'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Seven Steps Flowchart List */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-black text-white font-serif flex items-center gap-3">
            <span>{language === 'ar' ? 'المراحل التشغيلية السبع للفحص الهندسي' : 'The Seven Operational Inspection Stages'}</span>
          </h2>
          <span className="text-xs text-slate-400 hidden sm:inline font-mono">
            {language === 'ar' ? 'المرجع: كود البناء السعودي SBC' : 'Governing: Saudi Building Code SBC'}
          </span>
        </div>

        <div className="space-y-4">
          {steps.map((item, index) => (
              <div
                key={index}
                className="p-6 sm:p-7 rounded-3xl bg-[#0b1222] border border-slate-800/90 hover:border-slate-700 shadow-xl transition-all hover:translate-y-[-2px] space-y-4 relative overflow-hidden group"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start sm:items-center gap-4">
                    <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${item.badgeColor} text-white flex items-center justify-center font-black font-mono text-base shadow-lg shrink-0`}>
                      {item.stepNumber}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                          {item.stepNumber}
                        </span>
                        <h3 className="text-lg sm:text-xl font-bold text-white font-serif">
                          {language === 'ar' ? item.titleAr : item.titleEn}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {language === 'ar' ? item.roleAr : item.roleEn}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(language === 'ar' ? item.tagsAr : item.tagsEn).map((tag, tIdx) => (
                      <span
                        key={tIdx}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900 text-slate-300 border border-slate-800"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <p className="text-slate-300 text-sm leading-relaxed pt-1">
                  {language === 'ar' ? item.descAr : item.descEn}
                </p>
              </div>
          ))}
        </div>
      </div>

      {/* Responsibility & Governance Matrix: Lead Inspector vs SBC Standard */}
      <div className="p-8 rounded-3xl bg-[#0a1224] border border-slate-800 shadow-xl space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h3 className="text-2xl font-black text-white font-serif">
            {language === 'ar' ? 'مصفوفة الرقابة الهندسية واعتماد كود SBC' : 'Engineering Governance & SBC Audit Matrix'}
          </h3>
          <p className="text-slate-400 text-xs sm:text-sm">
            {language === 'ar'
              ? 'توزيع المهام والإجراءات الفنية المعتمدة بإشراف المهندس المراقب ومرجعية كود البناء السعودي'
              : 'Technical distribution of responsibilities under the Supervising Engineer and the Saudi Building Code'}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 text-start">
                <th className="py-3 px-4 text-start font-bold">{language === 'ar' ? 'المرحلة / الإجراء الفني' : 'Technical Stage / Action'}</th>
                <th className="py-3 px-4 text-center font-bold text-emerald-400">{language === 'ar' ? 'اشتراطات كود البناء السعودي (SBC)' : 'Saudi Building Code (SBC)'}</th>
                <th className="py-3 px-4 text-center font-bold text-sky-400">{language === 'ar' ? 'المهندس المراقب (م. أحمد هليل الذبياني)' : 'Supervising Engineer (Al-Dubyane)'}</th>
                <th className="py-3 px-4 text-center font-bold text-amber-400">{language === 'ar' ? 'القرار الإنشائي المعتمد' : 'Certified Structural Decision'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              <tr>
                <td className="py-3 px-4 font-bold">{language === 'ar' ? 'طلب المعاينة واستلام حديد التسليح' : 'Rebar Inspection Request'}</td>
                <td className="py-3 px-4 text-center text-slate-300">مطابقة اشتراطات SBC 304 و SBC 302</td>
                <td className="py-3 px-4 text-center font-bold text-sky-400">معاينة ميدانية وتدقيق الأقطار والأبعاد</td>
                <td className="py-3 px-4 text-center font-bold text-emerald-400">قبول المعاينة وبدء الفحص</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-bold">{language === 'ar' ? 'فحص الغطاء الخرساني (Cover)' : 'Concrete Cover Inspection'}</td>
                <td className="py-3 px-4 text-center text-slate-300">حد أدنى 40-50 مم وفق نوع العنصر وبيئته</td>
                <td className="py-3 px-4 text-center font-bold text-sky-400">التحقق بالرؤية الحاسوبية والبسكويت الخرساني</td>
                <td className="py-3 px-4 text-center font-bold text-emerald-400">اعتماد السماكة أو إلزام التصحيح</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-bold">{language === 'ar' ? 'مطابقة المخطط الإنشائي (Shop Drawing)' : 'Shop Drawing Verification'}</td>
                <td className="py-3 px-4 text-center text-slate-300">الالتزام الصارم بتفاصيل المخططات المرخصة</td>
                <td className="py-3 px-4 text-center font-bold text-sky-400">مقارنة بصرية وتراكبية بالذكاء الاصطناعي</td>
                <td className="py-3 px-4 text-center font-bold text-emerald-400">اعتماد المطابقة بنسبة مئوية</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-bold">{language === 'ar' ? 'إصدار إشعارات عدم المطابقة (NCR)' : 'NCR Formal Issuance'}</td>
                <td className="py-3 px-4 text-center text-slate-300">توثيق أي تفاوت أو مخالفة لبنود الكود</td>
                <td className="py-3 px-4 text-center font-bold text-sky-400">إصدار الخطاب الرسمي الفوري وتحديد المعالجة</td>
                <td className="py-3 px-4 text-center font-bold text-amber-400">إيقاف الصب لحين اكتمال التصحيح</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-bold">{language === 'ar' ? 'منح إذن الصب النهائي (Pouring Clearance)' : 'Final Pouring Clearance'}</td>
                <td className="py-3 px-4 text-center text-slate-300">سلامة العنصر وخلوه من الملاحظات الحرجة</td>
                <td className="py-3 px-4 text-center font-bold text-sky-400">التوقيع والاعتماد الرقمي للتقرير النهائي</td>
                <td className="py-3 px-4 text-center font-bold text-emerald-400">إذن صب رسمي معتمد ومرخص</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Action Buttons */}
        <div className="pt-4 flex flex-wrap items-center justify-center gap-4">
          {onStartInspection && (
            <button
              onClick={onStartInspection}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm shadow-lg shadow-amber-500/20 transition-all cursor-pointer hover:scale-[1.02] active:scale-95 flex items-center gap-2"
            >
              <span>{language === 'ar' ? 'ابدأ الفحص الميداني الآن' : 'Start Inspection Now'}</span>
            </button>
          )}

          {onOpenAbout && (
            <button
              onClick={onOpenAbout}
              className="px-6 py-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-200 hover:text-amber-300 border border-slate-700 font-bold text-sm transition-all cursor-pointer flex items-center gap-2"
            >
              <span>{language === 'ar' ? 'التعرف على المنظومة والمهندس المراقب' : 'About Platform & Supervising Engineer'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
