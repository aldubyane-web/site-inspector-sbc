import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useI18n } from '../i18n';

export const PWAInstallButton: React.FC = () => {
  const { canInstall, isInstalled, isIOS, triggerInstall } = usePWAInstall();
  const { language, dir } = useI18n();
  const isAr = language === 'ar';
  const [showIOSGuide, setShowIOSGuide] = useState<boolean>(false);

  if (isInstalled || (!canInstall && !isIOS)) return null;

  return (
    <>
      <button
        id="pwa-install-btn"
        type="button"
        onClick={() => {
          if (canInstall) {
            void triggerInstall();
          } else if (isIOS) {
            setShowIOSGuide(true);
          }
        }}
        className="px-2.5 py-1.5 min-h-[36px] rounded-xl text-xs font-black bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 transition-colors cursor-pointer whitespace-nowrap"
        title={isAr ? 'تثبيت التطبيق على الجهاز' : 'Install App on Device'}
      >
        {isAr ? 'تثبيت التطبيق' : 'Install App'}
      </button>

      {showIOSGuide && (
        <div
          dir={dir}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#0b1222] border border-slate-700 p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-black text-white font-serif">
                {isAr ? 'تثبيت مراقب الموقع الهندسي على iOS' : 'Install Smart Site Inspector on iOS'}
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white font-black cursor-pointer"
              >
                ×
              </button>
            </div>
            <ol className="space-y-2 text-xs text-slate-300 leading-relaxed list-decimal list-inside">
              <li>
                {isAr
                  ? 'افتح التطبيق عبر متصفح Safari واضغط على زر المشاركة (Share) أسفل الشاشة.'
                  : 'Open this app in Safari and tap the Share button at the bottom of the screen.'}
              </li>
              <li>
                {isAr
                  ? 'اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).'
                  : 'Select "Add to Home Screen" from the menu.'}
              </li>
              <li>
                {isAr
                  ? 'اضغط على «إضافة» (Add) ليعمل التطبيق بملء الشاشة مثل تطبيقات الجوال الأصلية.'
                  : 'Tap "Add" to launch the app in full-screen standalone mode.'}
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
            >
              {isAr ? 'حسناً' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
