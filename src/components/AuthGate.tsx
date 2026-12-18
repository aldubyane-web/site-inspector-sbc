import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../i18n';
import { SiteLogo } from './SiteLogo';

interface AuthGateProps {
  onOpenAbout: () => void;
  onOpenPrivacy: () => void;
}

type AuthTabMode = 'login' | 'signup';

export const AuthGate: React.FC<AuthGateProps> = ({ onOpenAbout, onOpenPrivacy }) => {
  const {
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    enterDemoMode,
    authError,
    authErrorCode,
    clearAuthError,
  } = useAuth();
  const { language, toggleLanguage, dir } = useI18n();
  const isAr = language === 'ar';

  const [tab, setTab] = useState<AuthTabMode>('login');
  const [isResetMode, setIsResetMode] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // Form fields
  const [fullName, setFullName] = useState<string>('');
  const [organizationName, setOrganizationName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [acceptedPrivacy, setAcceptedPrivacy] = useState<boolean>(false);

  const resetMessages = () => {
    setLocalError(null);
    setSuccessNotice(null);
    clearAuthError();
  };

  const handleGoogleSignIn = async () => {
    resetMessages();
    setIsSubmitting(true);
    await signInWithGoogle(language);
    setIsSubmitting(false);
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!email.trim() || !password) {
      setLocalError(
        isAr
          ? 'يرجى إدخال البريد الإلكتروني وكلمة المرور.'
          : 'Please enter both email address and password.'
      );
      return;
    }

    setIsSubmitting(true);
    await signInWithEmail(email, password, language);
    setIsSubmitting(false);
  };

  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!fullName.trim()) {
      setLocalError(isAr ? 'يرجى إدخال الاسم الكامل.' : 'Please enter your full name.');
      return;
    }
    if (!email.trim()) {
      setLocalError(isAr ? 'يرجى إدخال البريد الإلكتروني.' : 'Please enter your email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError(
        isAr
          ? 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.'
          : 'Password must be at least 6 characters long.'
      );
      return;
    }
    if (!acceptedPrivacy) {
      setLocalError(
        isAr
          ? 'يجب الموافقة على سياسة الخصوصية وشروط الاستخدام قبل إنشاء الحساب.'
          : 'You must accept the Privacy Policy and Terms of Use before creating an account.'
      );
      return;
    }

    setIsSubmitting(true);
    const res = await signUpWithEmail({
      fullName,
      organizationName,
      email,
      password,
      lang: language,
    });
    setIsSubmitting(false);

    if (res.ok && res.needsVerification) {
      setSuccessNotice(
        isAr
          ? 'تم إنشاء الحساب المحلي بنجاح.'
          : 'Local engineering account created successfully.'
      );
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!email.trim()) {
      setLocalError(
        isAr
          ? 'يرجى إدخال البريد الإلكتروني المسجل لاستعادة كلمة المرور.'
          : 'Please enter your registered email address to reset your password.'
      );
      return;
    }

    setIsSubmitting(true);
    const ok = await sendPasswordReset(email, language);
    setIsSubmitting(false);

    if (ok) {
      setSuccessNotice(
        isAr
          ? 'تم تسجيل طلب الاستعادة محلياً. يمكنك متابعة العمل عبر الدخول التجريبي السريع أو البريد الإلكتروني.'
          : 'Local recovery request noted. You can sign in directly or use Quick Demo Mode.'
      );
    }
  };

  const activeError = localError || authError;

  return (
    <div
      dir={dir}
      className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col justify-between relative overflow-x-hidden selection:bg-amber-500/30 selection:text-amber-200"
    >
      {/* Subtle Architectural Glows */}
      <div className="fixed top-0 left-1/4 w-[600px] h-[340px] bg-amber-500/5 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="fixed bottom-0 right-1/4 w-[600px] h-[340px] bg-emerald-500/5 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Top Utility Bar */}
      <header className="w-full border-b border-slate-800/80 bg-[#070b14]/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-1 rounded-xl bg-[#090e1a] border border-amber-500/30 shrink-0">
              <SiteLogo variant="icon" theme="dark" size="sm" />
            </div>
            <div>
              <div className="text-sm sm:text-base font-black text-amber-400 font-serif">
                {isAr ? 'مراقب الموقع الهندسي' : 'Smart Site Inspector'}
              </div>
              <div className="text-[11px] text-slate-400 font-semibold">
                {isAr ? 'الفحص الهندسي الميداني ومطابقة كود SBC' : 'AI Site Inspection & SBC Compliance'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenAbout}
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-300 hover:text-amber-300 bg-slate-900/80 border border-slate-800 hover:border-slate-700 transition-colors cursor-pointer"
            >
              {isAr ? 'من نحن' : 'About Us'}
            </button>
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-300 hover:text-emerald-300 bg-slate-900/80 border border-slate-800 hover:border-slate-700 transition-colors cursor-pointer"
            >
              {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
            </button>
            <button
              type="button"
              onClick={toggleLanguage}
              className="px-3 py-1.5 rounded-xl text-xs font-black bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-500/40 transition-colors cursor-pointer"
            >
              {isAr ? 'EN' : 'عربي'}
            </button>
          </div>
        </div>
      </header>

      {/* Center Auth Container */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left / Info Column */}
          <section className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-[#0b1326] via-[#0d1830] to-[#080d1a] border border-slate-800 p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-2xl">
            <div className="space-y-4">
              <div className="inline-block px-3 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold">
                {isAr ? 'منصة الفحص الهندسي الذكي' : 'Smart Engineering Inspection Platform'}
              </div>

              <h1 className="text-2xl sm:text-3xl font-black text-white font-serif leading-snug">
                {isAr ? 'مراقب الموقع الهندسي' : 'Smart Site Inspector'}
              </h1>

              <p className="text-sm text-slate-300 leading-relaxed">
                {isAr
                  ? 'نظام هندسي متكامل يمكّن المهندسين والمشرفين والمقاولين من فحص صور مواقع التنفيذ ومطابقتها مع المخططات الهندسية والمواصفات الفنية عبر الذكاء الاصطناعي، واستخراج جميع الملاحظات والعيوب في صفوف مستقلة، وحساب نسبة الامتثال، وإصدار تقارير هندسية احترافية جاهزة للاعتماد والتوثيق.'
                  : 'An integrated engineering platform enabling engineers, supervisors, and contractors to inspect construction site photos against approved drawings and specifications using AI, extract independent defect rows, compute dynamic compliance scores, and issue certified engineering reports.'}
              </p>

              <div className="pt-3 border-t border-slate-800/80 space-y-2.5 text-xs text-slate-300">
                <div className="flex items-start gap-2.5">
                  <span className="text-emerald-400 font-black">✓</span>
                  <span>
                    {isAr
                      ? 'حساب شخصي معزول لحفظ مشاريعك ومخططاتك وسجل الفحوصات الخاصة بك فقط.'
                      : 'Private isolated account for saving your own projects, blueprints, and inspection records.'}
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="text-emerald-400 font-black">✓</span>
                  <span>
                    {isAr
                      ? 'فحص بصري شامل ومقارنة دقيقة بالمخطط الهندسي المرفوع ونسبة امتثال ديناميكية.'
                      : 'Comprehensive visual inspection, blueprint comparison, and dynamic compliance scoring.'}
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="text-emerald-400 font-black">✓</span>
                  <span>
                    {isAr
                      ? 'إصدار تقارير هندسية متوافقة مع A4 (طباعة، PDF، PNG) ومزامنة خريطة الموقع والإحداثيات.'
                      : 'Certified A4 engineering reports (Print, PDF, PNG) with synced site map and GPS coordinates.'}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-1">
              <div className="text-slate-300 font-bold">
                {isAr ? 'تطوير أحمد الذبياني — المدينة المنورة، المملكة العربية السعودية' : 'Developed by Ahmed Al-Zubyani — Al Madinah, Saudi Arabia'}
              </div>
              <div>Ahmed@alzubyani.com | alzubyani.com</div>
            </div>
          </section>

          {/* Right / Auth Form Column */}
          <section className="lg:col-span-7 rounded-3xl bg-[#0b1222] border border-slate-800 p-6 sm:p-8 shadow-2xl flex flex-col justify-center">
            <div className="space-y-5">
              {/* Prominent Google Sign-In CTA */}
              <div className="space-y-2.5">
                <h2 className="text-lg sm:text-xl font-black text-white font-serif">
                  {isAr ? 'تسجيل الدخول إلى حسابك الهندسي' : 'Sign in to Your Engineering Account'}
                </h2>
                <p className="text-xs text-slate-400">
                  {isAr
                    ? 'اختر الدخول السريع عبر حساب Google أو استخدم بريدك الإلكتروني.'
                    : 'Continue quickly with your Google account or use your email address.'}
                </p>

                <button
                  id="auth-google-btn"
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleGoogleSignIn}
                  className="w-full py-3.5 px-4 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-950 font-black text-sm shadow-lg transition-colors cursor-pointer flex items-center justify-center gap-3 border border-slate-200"
                >
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-slate-950 text-white text-xs font-black">
                    G
                  </span>
                  <span>
                    {isAr ? 'المتابعة باستخدام حساب Google' : 'Continue with Google'}
                  </span>
                </button>
              </div>

              {/* Divider */}
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-800" />
                <span className="shrink mx-3 text-[11px] font-bold text-slate-500">
                  {isAr ? 'أو عبر البريد الإلكتروني' : 'OR WITH EMAIL'}
                </span>
                <div className="flex-grow border-t border-slate-800" />
              </div>

              {/* Tabs: Email Login vs Sign Up */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#070b14] border border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setIsResetMode(false);
                    resetMessages();
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black transition-colors cursor-pointer ${
                    tab === 'login'
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  {isAr ? 'تسجيل الدخول بالبريد الإلكتروني' : 'Sign In with Email'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('signup');
                    setIsResetMode(false);
                    resetMessages();
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black transition-colors cursor-pointer ${
                    tab === 'signup'
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  {isAr ? 'إنشاء حساب جديد' : 'Create New Account'}
                </button>
              </div>

              {/* Feedback Banners */}
              {activeError && (
                <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-bold leading-relaxed space-y-2.5">
                  <div>{activeError}</div>
                  {authErrorCode &&
                    (authErrorCode === 'auth/unauthorized-domain' ||
                      authErrorCode === 'auth/popup-blocked' ||
                      authErrorCode === 'auth/missing-config' ||
                      authErrorCode === 'auth/operation-not-allowed') && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => enterDemoMode(language)}
                          className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-colors cursor-pointer"
                        >
                          {isAr ? 'الدخول التجريبي السريع الآن' : 'Enter Quick Demo Mode Now'}
                        </button>
                        {authErrorCode !== 'auth/operation-not-allowed' && (
                          <button
                            type="button"
                            onClick={() => {
                              setTab('login');
                              setIsResetMode(false);
                              resetMessages();
                            }}
                            className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                          >
                            {isAr ? 'استخدام البريد الإلكتروني' : 'Use Email Sign-In'}
                          </button>
                        )}
                      </div>
                    )}
                </div>
              )}

              {successNotice && (
                <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs font-bold leading-relaxed">
                  {successNotice}
                </div>
              )}

              {/* Login / Forgot Password Form */}
              {tab === 'login' && !isResetMode && (
                <form onSubmit={handleEmailLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {isAr ? 'البريد الإلكتروني' : 'Email Address'}
                    </label>
                    <input
                      type="email"
                      required
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="engineer@company.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b14] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white placeholder:text-slate-600"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-slate-300">
                        {isAr ? 'كلمة المرور' : 'Password'}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setIsResetMode(true);
                          resetMessages();
                        }}
                        className="text-xs font-bold text-amber-400 hover:text-amber-300 cursor-pointer"
                      >
                        {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                      </button>
                    </div>
                    <input
                      type="password"
                      required
                      dir="ltr"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b14] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white placeholder:text-slate-600"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-60 text-slate-950 font-black text-sm shadow-lg shadow-amber-500/20 transition-colors cursor-pointer"
                  >
                    {isSubmitting
                      ? isAr
                        ? 'جاري تسجيل الدخول...'
                        : 'Signing in...'
                      : isAr
                      ? 'تسجيل الدخول'
                      : 'Sign In'}
                  </button>
                </form>
              )}

              {/* Forgot Password Form */}
              {tab === 'login' && isResetMode && (
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div className="text-xs text-slate-300 leading-relaxed">
                    {isAr
                      ? 'أدخل بريدك الإلكتروني المسجل وسنرسل لك رابطاً لإعادة تعيين كلمة المرور.'
                      : 'Enter your registered email address and we will send you a password reset link.'}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {isAr ? 'البريد الإلكتروني' : 'Email Address'}
                    </label>
                    <input
                      type="email"
                      required
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="engineer@company.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b14] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white placeholder:text-slate-600"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-black text-sm transition-colors cursor-pointer"
                    >
                      {isSubmitting
                        ? isAr
                          ? 'جاري الإرسال...'
                          : 'Sending...'
                        : isAr
                        ? 'إرسال رابط الاستعادة'
                        : 'Send Reset Link'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsResetMode(false);
                        resetMessages();
                      }}
                      className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition-colors cursor-pointer"
                    >
                      {isAr ? 'رجوع' : 'Back'}
                    </button>
                  </div>
                </form>
              )}

              {/* Sign Up Form */}
              {tab === 'signup' && (
                <form onSubmit={handleEmailSignup} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1.5">
                        {isAr ? 'الاسم الكامل *' : 'Full Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={isAr ? 'مثال: م. خالد العتيبي' : 'e.g. Eng. Khalid Al-Otaibi'}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b14] border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm text-white placeholder:text-slate-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1.5">
                        {isAr ? 'المكتب الهندسي / الشركة / المشروع (اختياري)' : 'Office / Company / Project (Optional)'}
                      </label>
                      <input
                        type="text"
                        value={organizationName}
                        onChange={(e) => setOrganizationName(e.target.value)}
                        placeholder={isAr ? 'اسم المكتب أو الجهة' : 'Engineering firm or project'}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b14] border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm text-white placeholder:text-slate-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {isAr ? 'البريد الإلكتروني *' : 'Email Address *'}
                    </label>
                    <input
                      type="email"
                      required
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="engineer@company.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b14] border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm text-white placeholder:text-slate-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {isAr ? 'كلمة المرور (6 أحرف فأكثر) *' : 'Password (min 6 characters) *'}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      dir="ltr"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b14] border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm text-white placeholder:text-slate-600"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#070b14] border border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptedPrivacy}
                      onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-emerald-500 rounded cursor-pointer shrink-0"
                    />
                    <span className="text-xs text-slate-300 leading-relaxed">
                      {isAr ? (
                        <>
                          أوافق على{' '}
                          <button
                            type="button"
                            onClick={onOpenPrivacy}
                            className="text-emerald-400 hover:text-emerald-300 underline font-bold cursor-pointer"
                          >
                            سياسة الخصوصية
                          </button>{' '}
                          وشروط الاستخدام وحفظ بيانات فحوصاتي ضمن حسابي الخاص.
                        </>
                      ) : (
                        <>
                          I agree to the{' '}
                          <button
                            type="button"
                            onClick={onOpenPrivacy}
                            className="text-emerald-400 hover:text-emerald-300 underline font-bold cursor-pointer"
                          >
                            Privacy Policy
                          </button>{' '}
                          and Terms of Use for saving inspection records in my account.
                        </>
                      )}
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-60 text-slate-950 font-black text-sm shadow-lg shadow-emerald-500/20 transition-colors cursor-pointer"
                  >
                    {isSubmitting
                      ? isAr
                        ? 'جاري إنشاء الحساب...'
                        : 'Creating account...'
                      : isAr
                      ? 'إنشاء الحساب والبدء'
                      : 'Create Account & Start'}
                  </button>
                </form>
              )}

              {/* Quick Demo Mode Option */}
              <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">
                  {isAr
                    ? 'هل ترغب بتجربة التطبيق مباشرة قبل التسجيل؟'
                    : 'Want to preview the inspector before registering?'}
                </span>
                <button
                  id="auth-demo-mode-btn"
                  type="button"
                  onClick={() => enterDemoMode(language)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 hover:text-amber-200 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'الدخول التجريبي السريع' : 'Quick Demo Mode'}
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Bottom Legal & Identity Strip */}
      <footer className="border-t border-slate-800/80 bg-[#070b14]/90 py-4 px-4">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>
            {isAr
              ? 'مراقب الموقع الهندسي (Smart Site Inspector) — تطوير أحمد الذبياني'
              : 'Smart Site Inspector — Developed by Ahmed Al-Zubyani'}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenAbout}
              className="hover:text-amber-300 transition-colors cursor-pointer font-bold"
            >
              {isAr ? 'من نحن' : 'About Us'}
            </button>
            <span className="text-slate-700">|</span>
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="hover:text-emerald-300 transition-colors cursor-pointer font-bold"
            >
              {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
