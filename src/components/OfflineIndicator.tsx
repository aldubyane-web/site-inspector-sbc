import React, { useEffect, useState } from 'react';
import { useI18n } from '../i18n';

export const OfflineIndicator: React.FC = () => {
  const { language, dir } = useI18n();
  const isAr = language === 'ar';
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      dir={dir}
      role="status"
      aria-live="polite"
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:start-4 z-50 max-w-md px-4 py-3 rounded-2xl bg-[#0b1222]/95 border border-amber-500/50 text-amber-200 text-xs font-bold shadow-2xl print:hidden"
    >
      {isAr
        ? 'أنت تعمل حالياً دون اتصال بالإنترنت. يمكنك استعراض تقاريرك المحفوظة، وسيتطلب الفحص بالذكاء الاصطناعي إعادة الاتصال.'
        : 'You are currently offline. Saved reports remain viewable; AI inspection requires an internet connection.'}
    </div>
  );
};
