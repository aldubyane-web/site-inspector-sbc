import React from 'react';
import { useI18n } from '../i18n';

interface AboutUsViewProps {
  onStartInspection?: () => void;
  onOpenWorkflow?: () => void;
  onOpenPrivacy?: () => void;
  isModal?: boolean;
}

export const AboutUsView: React.FC<AboutUsViewProps> = ({
  onStartInspection,
  onOpenWorkflow,
  onOpenPrivacy,
  isModal = false,
}) => {
  const { language, dir } = useI18n();
  const isAr = language === 'ar';

  return (
    <div dir={dir} className={`${isModal ? 'space-y-6' : 'space-y-10 pb-12'} animate-fade-in`}>
      {/* Header Banner */}
      <div
        className={`relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#0a1224] via-[#0d1830] to-[#070b14] border border-slate-800 shadow-2xl ${
          isModal ? 'p-6' : 'p-8 sm:p-12'
        }`}
      >
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none -z-0" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-sky-600/10 rounded-full blur-3xl pointer-events-none -z-0" />

        <div className="relative z-10 max-w-4xl space-y-5">
          <div className="inline-block px-3 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold">
            {isAr ? 'من نحن — التعريف بالمنصة والمطور' : 'About Us — Platform & Developer Profile'}
          </div>

          <h1
            className={`${
              isModal ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-5xl'
            } font-black tracking-tight text-white font-serif leading-tight`}
          >
            {isAr ? (
              <>
                مراقب الموقع الهندسي{' '}
                <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300 bg-clip-text text-transparent">
                  (Smart Site Inspector)
                </span>
              </>
            ) : (
              <>
                Smart Site Inspector —{' '}
                <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300 bg-clip-text text-transparent">
                  AI Engineering Site Supervision
                </span>
              </>
            )}
          </h1>

          <p className="text-slate-300 text-sm sm:text-lg leading-relaxed max-w-3xl">
            {isAr
              ? 'يهدف تطبيق «مراقب الموقع الهندسي» إلى تمكين المهندسين والمشرفين والمقاولين من فحص صور مواقع التنفيذ ومطابقتها مع المخططات الهندسية والمواصفات باستخدام الذكاء الاصطناعي، واستخراج الملاحظات والعيوب في صفوف مستقلة، وحساب نسبة الامتثال ديناميكياً، وإصدار تقارير هندسية احترافية جاهزة للاعتماد والتوثيق وفق متطلبات كود البناء السعودي (SBC).'
              : 'Smart Site Inspector empowers engineers, site supervisors, and contractors to inspect construction site photographs and compare them against engineering blueprints and specifications using AI—extracting every observation and defect into independent rows, calculating dynamic compliance scores, and generating professional engineering reports ready for approval and documentation under the Saudi Building Code (SBC).'}
          </p>

          {/* Official Core Metadata Badges */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3">
            <div className="p-3.5 rounded-2xl bg-[#091122]/80 border border-amber-500/30 backdrop-blur-sm">
              <span className="text-amber-400 text-xs block font-bold mb-1">
                {isAr ? 'التطوير والإشراف' : 'Developer & Supervision'}
              </span>
              <span className="text-white font-black text-sm block">
                {isAr ? 'تطوير أحمد الذبياني' : 'Developed by Ahmed Al-Zubyani'}
              </span>
              <span className="text-slate-400 text-[11px] block mt-0.5">
                {isAr ? 'م. أحمد هليل الذبياني' : 'Eng. Ahmed Hulaiel Al-Zubyani'}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#091122]/80 border border-emerald-500/30 backdrop-blur-sm">
              <span className="text-emerald-400 text-xs block font-bold mb-1">
                {isAr ? 'الموقع الجغرافي' : 'Location'}
              </span>
              <span className="text-white font-black text-sm block">
                {isAr ? 'المدينة المنورة' : 'Al Madinah Al Munawwarah'}
              </span>
              <span className="text-slate-400 text-[11px] block mt-0.5">
                {isAr ? 'المملكة العربية السعودية' : 'Kingdom of Saudi Arabia'}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#091122]/80 border border-sky-500/30 backdrop-blur-sm">
              <span className="text-sky-400 text-xs block font-bold mb-1">
                {isAr ? 'البريد الإلكتروني الرسمي' : 'Official Email'}
              </span>
              <a
                href="mailto:Ahmed@alzubyani.com"
                dir="ltr"
                className="text-white hover:text-sky-300 font-black text-sm block break-all transition-colors"
              >
                Ahmed@alzubyani.com
              </a>
              <span className="text-slate-400 text-[11px] block mt-0.5">
                {isAr ? 'للدعم والاستفسارات والخصوصية' : 'Support, inquiries & privacy'}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#091122]/80 border border-purple-500/30 backdrop-blur-sm">
              <span className="text-purple-400 text-xs block font-bold mb-1">
                {isAr ? 'الموقع الإلكتروني' : 'Official Website'}
              </span>
              <a
                href="https://alzubyani.com"
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="text-white hover:text-purple-300 font-black text-sm block transition-colors"
              >
                alzubyani.com
              </a>
              <span className="text-slate-400 text-[11px] block mt-0.5">
                {isAr ? 'بوابة المنصة والمعلومات الرسمية' : 'Official platform portal'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Vision & Capabilities Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-6 sm:p-7 rounded-3xl bg-[#0b1222] border border-slate-800 shadow-xl space-y-3">
          <h2 className="text-lg font-black text-white font-serif">
            {isAr ? 'الرؤية والهدف الهندسي' : 'Engineering Vision & Mission'}
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            {isAr
              ? 'رفع كفاءة الرقابة الميدانية في المشاريع الإنشائية عبر أتمتة الفحص البصري وتقليل الأخطاء التنفيذية، ومساعدة المهندس المراقب على رصد جميع العيوب والملاحظات الظاهرة بدقة وموضوعية دون اختصار أو قوالب ثابتة.'
              : 'Elevating field supervision quality in construction projects by automating visual inspection, minimizing execution errors, and helping engineers capture every visible defect objectively without rigid templates.'}
          </p>
        </div>

        <div className="p-6 sm:p-7 rounded-3xl bg-[#0b1222] border border-slate-800 shadow-xl space-y-3">
          <h2 className="text-lg font-black text-white font-serif">
            {isAr ? 'المطابقة الشاملة مع المخططات والكود' : 'Blueprint & SBC Compliance Matching'}
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            {isAr
              ? 'قراءة شاملة لصور الموقع والمخططات الهندسية المرفقة (صور أو PDF)، ومقارنة الأبعاد والتفاصيل والمواد والفواصل والمناسيب بما يظهر فعلياً في الموقع، مع ربط الملاحظات ببنود كود البناء السعودي (SBC) وحساب نسبة الامتثال ديناميكياً.'
              : 'Comprehensive reading of site photos and attached engineering blueprints (image or PDF), comparing actual execution against dimensions, details, materials, joints, and Saudi Building Code (SBC) clauses with dynamic compliance scoring.'}
          </p>
        </div>

        <div className="p-6 sm:p-7 rounded-3xl bg-[#0b1222] border border-slate-800 shadow-xl space-y-3">
          <h2 className="text-lg font-black text-white font-serif">
            {isAr ? 'التقارير الاحترافية والتوثيق الميداني' : 'Professional Reporting & Documentation'}
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            {isAr
              ? 'توليد تقارير فحص هندسية متكاملة باللغتين العربية والإنجليزية تتضمن جدول الملاحظات المستقل (DEF-01...)، وخريطة الموقع وإحداثيات نقاط التحقق، وجاهزية فورية للطباعة والحفظ كملفات PDF وصفحات A4 وصور.'
              : 'Generating bilingual Arabic/English engineering reports featuring independent defect logs (DEF-01...), synchronized site map & GPS coordinates, and instant A4 print, PDF, and PNG export.'}
          </p>
        </div>
      </div>

      {/* Developer & Official Contact Ribbon */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#091122] via-[#0d1b38] to-[#091122] border border-slate-800 shadow-xl space-y-5">
        <div className="space-y-2 text-center max-w-3xl mx-auto">
          <h3 className="text-xl sm:text-2xl font-black text-white font-serif">
            {isAr ? 'معلومات المطور والتواصل الرسمي' : 'Developer & Official Contact Information'}
          </h3>
          <p className="text-slate-200 text-sm sm:text-base font-bold leading-relaxed">
            {isAr
              ? 'تطوير أحمد الذبياني — المدينة المنورة، المملكة العربية السعودية | البريد الإلكتروني: Ahmed@alzubyani.com | الموقع: alzubyani.com'
              : 'Developed by Ahmed Al-Zubyani — Al Madinah, Kingdom of Saudi Arabia | Email: Ahmed@alzubyani.com | Website: alzubyani.com'}
          </p>
        </div>

        {!isModal && (
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            {onStartInspection && (
              <button
                type="button"
                onClick={onStartInspection}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
              >
                {isAr ? 'بدء الفحص الهندسي الميداني' : 'Start Field Inspection'}
              </button>
            )}

            {onOpenWorkflow && (
              <button
                type="button"
                onClick={onOpenWorkflow}
                className="px-5 py-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-200 hover:text-amber-300 border border-slate-700 font-bold text-sm transition-all cursor-pointer"
              >
                {isAr ? 'استعراض آلية العمل' : 'Explore Workflow'}
              </button>
            )}

            {onOpenPrivacy && (
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="px-5 py-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-emerald-300 border border-emerald-500/40 font-bold text-sm transition-all cursor-pointer"
              >
                {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
