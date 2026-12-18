import React from 'react';
import { useI18n } from '../i18n';

interface PrivacyPolicyViewProps {
  onOpenAbout?: () => void;
  onStartInspection?: () => void;
  isModal?: boolean;
}

export const PrivacyPolicyView: React.FC<PrivacyPolicyViewProps> = ({
  onOpenAbout,
  onStartInspection,
  isModal = false,
}) => {
  const { language, dir } = useI18n();
  const isAr = language === 'ar';

  return (
    <div dir={dir} className={`${isModal ? 'space-y-6' : 'space-y-8 pb-12'} animate-fade-in`}>
      {/* Header Banner */}
      <div
        className={`relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#0a1224] via-[#0d1830] to-[#070b14] border border-slate-800 shadow-2xl ${
          isModal ? 'p-6' : 'p-8 sm:p-10'
        }`}
      >
        <div className="relative z-10 max-w-4xl space-y-4">
          <div className="inline-block px-3 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
            {isAr
              ? 'الخصوصية وحماية البيانات — متوافق مع Google OAuth و Google Play'
              : 'Privacy & Data Protection — Google OAuth & Google Play Compliant'}
          </div>

          <h1
            className={`${
              isModal ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
            } font-black tracking-tight text-white font-serif leading-tight`}
          >
            {isAr
              ? 'سياسة الخصوصية — مراقب الموقع الهندسي (Smart Site Inspector)'
              : 'Privacy Policy — Smart Site Inspector'}
          </h1>

          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            {isAr
              ? 'توضح هذه السياسة بشفافية كاملة كيفية جمع واستخدام وحماية بيانات المستخدمين والصور والمخططات الهندسية داخل تطبيق «مراقب الموقع الهندسي»، مع التزامنا الكامل بسرية مشاريعكم وحقوقكم الكاملة في إدارة بياناتكم أو حذفها.'
              : 'This policy transparently explains how user data, construction site photos, and engineering blueprints are collected, used, and safeguarded within Smart Site Inspector, upholding full project confidentiality and user data control rights.'}
          </p>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 pt-1">
            <span>
              {isAr ? 'آخر تحديث: 2026' : 'Last Updated: 2026'}
            </span>
            <span className="text-slate-700">|</span>
            <span>
              {isAr
                ? 'التواصل الرسمي للخصوصية: Ahmed@alzubyani.com'
                : 'Privacy Contact: Ahmed@alzubyani.com'}
            </span>
          </div>
        </div>
      </div>

      {/* Four Core Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Clause 1 */}
        <section className="p-6 rounded-3xl bg-[#0b1222] border border-slate-800 shadow-xl space-y-3">
          <div className="text-xs font-black text-amber-400">
            {isAr ? 'البند الأول' : 'Section 01'}
          </div>
          <h2 className="text-lg font-black text-white font-serif">
            {isAr ? 'البيانات التي يتم جمعها' : 'Data We Collect'}
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            {isAr
              ? 'يقتصر الجمع على البيانات الضرورية لتشغيل حسابك الهندسي وتوثيق تقاريرك، وتشمل:'
              : 'We collect only the information necessary to operate your engineering account and document your inspections, including:'}
          </p>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-300 pt-1">
            <li className="flex items-start gap-2">
              <span className="text-amber-400 font-black">-</span>
              <span>
                {isAr
                  ? 'بيانات الحساب الأساسية: الاسم الكامل، البريد الإلكتروني، واسم المكتب الهندسي أو الشركة أو المشروع (اختياري).'
                  : 'Basic account information: full name, email address, and optional engineering office, company, or project name.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-400 font-black">-</span>
              <span>
                {isAr
                  ? 'مواد الفحص المرفوعة: صور مواقع التنفيذ، المخططات الهندسية (صور أو ملفات PDF)، وإحداثيات الموقع الجغرافي المعتمدة من قبلك.'
                  : 'Uploaded inspection media: construction site photographs, engineering blueprints (images or PDFs), and user-approved site map coordinates.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-400 font-black">-</span>
              <span>
                {isAr
                  ? 'سجلات الفحوصات والتقارير: الملاحظات المستخرجة، نسب الامتثال، وبيانات المشاريع المحفوظة داخل حسابك.'
                  : 'Inspection records and reports: extracted observations, compliance scores, and project metadata stored under your account.'}
              </span>
            </li>
          </ul>
        </section>

        {/* Clause 2 */}
        <section className="p-6 rounded-3xl bg-[#0b1222] border border-slate-800 shadow-xl space-y-3">
          <div className="text-xs font-black text-emerald-400">
            {isAr ? 'البند الثاني' : 'Section 02'}
          </div>
          <h2 className="text-lg font-black text-white font-serif">
            {isAr ? 'كيفية استخدام البيانات' : 'How Your Data Is Used'}
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            {isAr
              ? 'تُستخدم بياناتك والملفات التي ترفعها حصرياً للأغراض الهندسية والتشغيلية التالية:'
              : 'Your data and uploaded files are used exclusively for the following engineering and operational purposes:'}
          </p>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-300 pt-1">
            <li className="flex items-start gap-2">
              <span className="text-emerald-400 font-black">-</span>
              <span>
                {isAr
                  ? 'إجراء التحليل البصري والهندسي لصور الموقع ومقارنتها بالمخططات المرفوعة عبر نماذج الذكاء الاصطناعي.'
                  : 'Performing visual and engineering analysis of site photos and comparing them against uploaded blueprints via AI models.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-emerald-400 font-black">-</span>
              <span>
                {isAr
                  ? 'حفظ سجل مشاريعك وفحوصاتك وإصدار التقارير الهندسية المعتمدة (PDF و PNG وطباعة A4).'
                  : 'Saving your project and inspection history and generating certified engineering reports (PDF, PNG, and A4 printouts).'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-emerald-400 font-black">-</span>
              <span>
                {isAr
                  ? 'لا يتم بيع بيانات المستخدمين أو تأجيرها أو مشاركتها إطلاقاً مع أي طرف ثالث لأغراض التسويق أو الإعلانات.'
                  : 'User data is never sold, rented, or shared with any third party for marketing or advertising purposes.'}
              </span>
            </li>
          </ul>
        </section>

        {/* Clause 3 */}
        <section className="p-6 rounded-3xl bg-[#0b1222] border border-slate-800 shadow-xl space-y-3">
          <div className="text-xs font-black text-sky-400">
            {isAr ? 'البند الثالث' : 'Section 03'}
          </div>
          <h2 className="text-lg font-black text-white font-serif">
            {isAr ? 'سرية المخططات وصور الموقع' : 'Confidentiality of Drawings & Site Photos'}
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            {isAr
              ? 'تبقى كافة المخططات الهندسية وصور المواقع والتقارير الصادرة ملكاً حصرياً للمستخدم أو الجهة المالكة للمشروع، ولا يطّلع عليها أي مستخدم آخر.'
              : 'All engineering blueprints, site photographs, and generated reports remain the exclusive property of the user or project owner and are never accessible to other users.'}
          </p>
          <p className="text-slate-400 text-xs sm:text-sm leading-relaxed">
            {isAr
              ? 'يتم عزل بيانات كل حساب برمجياً وعلى مستوى قواعد أمان قاعدة البيانات بحيث لا يُسمح بالوصول إلى سجلات المشاريع أو الفحوصات إلا لصاحب الحساب الموثّق نفسه.'
              : 'Each account is strictly isolated at both the application and database security-rule levels so only the authenticated owner can read, update, or delete their projects and inspection records.'}
          </p>
        </section>

        {/* Clause 4 */}
        <section className="p-6 rounded-3xl bg-[#0b1222] border border-slate-800 shadow-xl space-y-3">
          <div className="text-xs font-black text-amber-300">
            {isAr ? 'البند الرابع' : 'Section 04'}
          </div>
          <h2 className="text-lg font-black text-white font-serif">
            {isAr ? 'أمن البيانات وحقوق المستخدم' : 'Data Security & User Rights'}
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            {isAr
              ? 'نعتمد اتصالات مشفّرة (HTTPS) ونظام مصادقة آمن عبر Google Firebase Authentication وقواعد حماية صارمة لقاعدة البيانات.'
              : 'We rely on encrypted HTTPS transport, secure Google Firebase Authentication, and strict per-user database security rules.'}
          </p>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-300 pt-1">
            <li className="flex items-start gap-2">
              <span className="text-amber-300 font-black">-</span>
              <span>
                {isAr
                  ? 'حق تعديل بيانات حسابك والمهندس والمكتب الهندسي في أي وقت من قائمة «حسابي».'
                  : 'Right to update your profile, engineer details, and organization name at any time from your account settings.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-300 font-black">-</span>
              <span>
                {isAr
                  ? 'حق تصدير تقاريرك الهندسية وحفظها محلياً أو بصيغ الطباعة والصور في أي وقت.'
                  : 'Right to export and retain your engineering reports in print, PDF, or image formats at any time.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-300 font-black">-</span>
              <span>
                {isAr
                  ? 'حق حذف حسابك وكافة بيانات مشاريعك وسجلات فحوصاتك نهائياً من داخل التطبيق مباشرة أو عبر مراسلة البريد المخصص للخصوصية.'
                  : 'Right to permanently delete your account and all saved project/inspection data directly from within the app or by emailing our privacy contact.'}
              </span>
            </li>
          </ul>
        </section>
      </div>

      {/* Contact & Deletion Request Box */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#091122] via-[#0d1b38] to-[#091122] border border-slate-800 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h3 className="text-base font-black text-white font-serif">
            {isAr ? 'التواصل بخصوص الخصوصية وطلبات البيانات' : 'Privacy Inquiries & Data Requests'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {isAr
              ? 'لأي استفسار حول سياسة الخصوصية أو طلبات حذف البيانات، يرجى التواصل مع المطور: أحمد الذبياني — المدينة المنورة، المملكة العربية السعودية.'
              : 'For any privacy inquiries or data deletion requests, please contact the developer: Ahmed Al-Zubyani — Al Madinah, Saudi Arabia.'}
          </p>
          <div className="text-xs font-bold text-amber-300" dir="ltr">
            Ahmed@alzubyani.com | https://alzubyani.com
          </div>
        </div>

        {!isModal && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenAbout && (
              <button
                type="button"
                onClick={onOpenAbout}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                {isAr ? 'صفحة من نحن' : 'About Us'}
              </button>
            )}
            {onStartInspection && (
              <button
                type="button"
                onClick={onStartInspection}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                {isAr ? 'العودة إلى الفحص الهندسي' : 'Back to Site Inspector'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
