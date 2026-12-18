import React from 'react';
import { useI18n } from '../i18n';

interface EngineeringFeaturesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartInspection: () => void;
}

export const EngineeringFeaturesModal: React.FC<EngineeringFeaturesModalProps> = ({
  isOpen,
  onClose,
  onStartInspection,
}) => {
  const { language, dir } = useI18n();

  if (!isOpen) return null;

  const features = [
    {
      num: '01',
      tag: language === 'ar' ? 'الذكاء الاصطناعي الإنشائي' : 'Structural AI Vision',
      title: language === 'ar' ? 'الفحص البصري الميداني الدقيق' : 'Sub-millimeter Visual Inspection',
      description:
        language === 'ar'
          ? 'تحليل فوري فائق الدقة لصور الموقع الإنشائي باستخدام نماذج الرؤية الحاسوبية لاكتشاف العيوب الخرسانية، التعشيش، تسويس الصب، وانكشاف حديد التسليح.'
          : 'High-precision visual analysis of jobsite photographs to detect concrete segregation, honeycombing, voiding, and rebar exposure.',
      codeRef: 'SBC 304 - Cl. 26.5',
      badgeColor: 'from-amber-500/20 to-amber-600/10 border-amber-500/40 text-amber-300',
    },
    {
      num: '02',
      tag: language === 'ar' ? 'مطابقة المخططات المعتمدة' : 'Shop Drawing Verification',
      title: language === 'ar' ? 'مقارنة المخطط التنفيذي بالواقع' : 'Blueprint vs. As-Built Comparison',
      description:
        language === 'ar'
          ? 'مطابقة أبعاد المقاطع الخرسانية ومحاور الأعمدة وتباعد الكانات ومناطق التكثيف مع المخططات التنفيذية المعتمدة بنمط العرض المزدوج ونمط التراكب الشفاف.'
          : 'Automatic verification of concrete member cross-sections, stirrup pitches, splice zones, and column axes against approved shop drawings.',
      codeRef: 'SBC 302 - Ch. 3',
      badgeColor: 'from-sky-500/20 to-blue-600/10 border-sky-500/40 text-sky-300',
    },
    {
      num: '03',
      tag: language === 'ar' ? 'الامتثال النظامي' : 'Regulatory Compliance',
      title: language === 'ar' ? 'التدقيق الآلي وفق كود البناء السعودي' : 'Saudi Building Code SBC Engine',
      description:
        language === 'ar'
          ? 'ربط كل ملاحظة إنشائية برقم البند الصريح في كود البناء السعودي (SBC 304, SBC 302, SBC 201) مع توضيح حدود التفاوت المسموحة وإجراءات المعالجة النظامية.'
          : 'Instant statutory mapping to explicit clauses within the Saudi Building Code (SBC 304, 302, 201) with permissible construction tolerances.',
      codeRef: 'SBC 201 / SBC 304',
      badgeColor: 'from-emerald-500/20 to-teal-600/10 border-emerald-500/40 text-emerald-300',
    },
    {
      num: '04',
      tag: language === 'ar' ? 'تقارير فنية موثوقة' : 'Certified Documentation',
      title: language === 'ar' ? 'إصدار تقارير فنية رسمية وتواقيع رقمية' : 'Official PDF Reports & Signatures',
      description:
        language === 'ar'
          ? 'تصدير وثائق فحص رسمية بصيغة PDF تتضمن شعار المشروع، اسم المهندس المشرف، التوقيع الرقمي، التواريخ الهجرية والميلادية، وقرار اعتماد إذن الصب.'
          : 'Generate authoritative PDF inspection dossiers featuring site credentials, tri-party digital signatures, dual Hijri/Gregorian dates, and pour approvals.',
      codeRef: 'SBC Certified QC',
      badgeColor: 'from-purple-500/20 to-indigo-600/10 border-purple-500/40 text-purple-300',
    },
    {
      num: '05',
      tag: language === 'ar' ? 'أرشيف واستدعاء المشاريع' : 'Project Dossiers Archive',
      title: language === 'ar' ? 'إدارة المشاريع واستدعاء التقارير السابقة' : 'Project Management & Report Recall',
      description:
        language === 'ar'
          ? 'أرشفة سحابية ومحلية منظمة لكافة المشاريع الإنشائية مع إمكانية استدعاء أي فحص سابق وإعادة فتحه وتعديله أو تصديره بنقرة واحدة.'
          : 'Dossier storage preserving project metadata, past inspection runs, and one-click recall of historic inspection records for audits.',
      codeRef: 'ISO 9001 / QC Archive',
      badgeColor: 'from-orange-500/20 to-amber-600/10 border-orange-500/40 text-orange-300',
    },
    {
      num: '06',
      tag: language === 'ar' ? 'القياسات المترية' : 'Field Metrology',
      title: language === 'ar' ? 'مسطرة الفحص والقياس الميداني التفاعلي' : 'Interactive Metric Calibration',
      description:
        language === 'ar'
          ? 'أداة قياس رقمية لمعايرة سمك الغطاء الخرساني (Concrete Cover)، تباعد أسياخ التسليح، وقياس اتساع الشروخ بالمليمتر على صورة الموقع مباشرة.'
          : 'On-image calibration tool to measure concrete cover thickness, rebar clear spacing, and crack widths directly on high-res site photos.',
      codeRef: 'SBC 304 - Table 20.6',
      badgeColor: 'from-amber-400/20 to-yellow-600/10 border-yellow-500/40 text-yellow-300',
    },
  ];

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="bg-[#090f1d] border border-amber-500/30 rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-hidden shadow-2xl flex flex-col relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div className="p-6 sm:p-8 bg-gradient-to-r from-[#0d162b] via-[#101b35] to-[#0d162b] border-b border-slate-800 flex items-center justify-between relative">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                {language === 'ar' ? 'منظومة مراقب الموقع الهندسي' : 'Engineering Site Monitor Suite'}
              </span>
              <span className="text-slate-500 text-xs">•</span>
              <span className="text-slate-400 text-xs font-mono">SBC 2026</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white font-serif tracking-tight">
              {language === 'ar' ? 'الميزات الهندسية الشاملة للمنظومة' : 'Comprehensive System Engineering Features'}
            </h2>
          </div>

          <button
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-all cursor-pointer border border-slate-700 text-lg font-bold leading-none"
            title={language === 'ar' ? 'إغلاق' : 'Close'}
            aria-label={language === 'ar' ? 'إغلاق' : 'Close'}
          >
            ×
          </button>
        </div>

        {/* Features Grid Body */}
        <div className="p-6 sm:p-8 overflow-y-auto flex-1 space-y-5 custom-scrollbar">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {features.map((item, idx) => (
              <div
                key={idx}
                className="bg-[#0e1628] hover:bg-[#121c33] border border-slate-800 hover:border-amber-500/40 rounded-2xl p-5 transition-all duration-200 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-mono font-black text-amber-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-700/80">
                        {item.num}
                      </span>
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${item.badgeColor}`}>
                        {item.tag}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                      {item.codeRef}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-white group-hover:text-amber-300 transition-colors mb-2">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Standards Banner */}
          <div className="p-4 rounded-2xl bg-[#080d19] border border-amber-500/20 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 font-black">
                ✓
              </div>
              <div>
                <span className="font-bold text-slate-200 block">
                  {language === 'ar'
                    ? 'مطابق لاشتراطات كود البناء السعودي ومنصة بلدي'
                    : 'Compliant with Saudi Building Code & Balady Platform'}
                </span>
                <span className="text-slate-400 text-[11px]">
                  {language === 'ar'
                    ? 'اعتماد هندسي موثوق تحت إشراف م. أحمد هليل الذبياني'
                    : 'Civil Engineering Supervision by Eng. Ahmed Al-Dubyane'}
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                onClose();
                onStartInspection();
              }}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#e5b842] via-[#dfa938] to-[#c99525] hover:from-[#f0c554] hover:to-[#dfa938] text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all cursor-pointer hover:scale-[1.02] active:scale-95"
            >
              <span>{language === 'ar' ? 'ابدأ الفحص الهندسي الآن' : 'Start Site Inspection Now'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
