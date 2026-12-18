import React, { useState } from 'react';

import { FavoriteClauseItem, FavoriteObservationItem, SBCFullClause } from '../types';
import { useI18n } from '../i18n';

interface FavoritesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  favoriteClauses: FavoriteClauseItem[];
  favoriteObservations: FavoriteObservationItem[];
  onRemoveClause?: (id: string) => void;
  onRemoveObservation?: (id: string) => void;
  onRemoveClauseFavorite?: any;
  onRemoveObservationFavorite?: any;
  onSelectClause: (clauseNumber: string) => void;
}

export const FavoritesDrawer: React.FC<FavoritesDrawerProps> = ({
  isOpen,
  onClose,
  favoriteClauses,
  favoriteObservations,
  onRemoveClause,
  onRemoveObservation,
  onRemoveClauseFavorite,
  onRemoveObservationFavorite,
  onSelectClause,
}) => {
  const { language, dir } = useI18n();
  const [activeTab, setActiveTab] = useState<'clauses' | 'observations'>('clauses');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleRemoveClauseItem = (id: string) => {
    if (onRemoveClause) onRemoveClause(id);
    else if (onRemoveClauseFavorite) {
      const item = favoriteClauses.find((c) => c.id === id || c.clauseNumber === id);
      if (item) onRemoveClauseFavorite(item as any);
    }
  };

  const handleRemoveObsItem = (id: string) => {
    if (onRemoveObservation) onRemoveObservation(id);
    else if (onRemoveObservationFavorite) {
      const item = favoriteObservations.find((o) => o.id === id);
      if (item) onRemoveObservationFavorite(item as any);
    }
  };

  if (!isOpen) return null;

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg h-full bg-[#0b1020] border-s border-slate-800 shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-end duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-amber-950/30 to-slate-900 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            
            <div>
              <h3 className="text-base font-bold text-white">
                {language === 'ar' ? 'المفضلة الهندسية السريعة' : 'Engineering Favorites'}
              </h3>
              <p className="text-xs text-slate-400">
                {language === 'ar' ? 'بنود الكود والملاحظات الأكثر استخداماً وتكراراً' : 'Saved clauses and inspection templates'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <span className="text-base leading-none font-bold">×</span>
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="grid grid-cols-2 p-3 bg-slate-900/90 border-b border-slate-800 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('clauses')}
            className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
              activeTab === 'clauses'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            
            <span>{language === 'ar' ? 'بنود الكود المحفوظة' : 'Saved SBC Clauses'}</span>
            <span className="px-1.5 py-0.5 rounded-full bg-slate-800 text-[10px] font-mono">
              {favoriteClauses.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('observations')}
            className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
              activeTab === 'observations'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            
            <span>{language === 'ar' ? 'قوالب الملاحظات' : 'Saved Observations'}</span>
            <span className="px-1.5 py-0.5 rounded-full bg-slate-800 text-[10px] font-mono">
              {favoriteObservations.length}
            </span>
          </button>
        </div>

        {/* Scrollable List */}
        <div className="p-4 overflow-y-auto space-y-3 flex-1 text-xs">
          {activeTab === 'clauses' && (
            <>
              {favoriteClauses.length === 0 ? (
                <div className="text-center py-16 text-slate-500 space-y-2">
                  
                  <p>{language === 'ar' ? 'لم يتم حفظ أي بند في المفضلة بعد.' : 'No saved clauses yet.'}</p>
                  <p className="text-[11px] text-slate-600">
                    {language === 'ar'
                      ? 'اضغط على زر ( أضف للمفضلة) عند استعراض أي بند من كود البناء'
                      : 'Click Add to Favorites on any SBC clause to access it quickly'}
                  </p>
                </div>
              ) : (
                favoriteClauses.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-amber-500/30 transition-all space-y-2 group"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-bold text-[11px] border border-amber-500/30">
                          {item.code}
                        </span>
                        <span className="font-mono text-slate-400 text-[11px]">{item.clauseNumber}</span>
                        {item.isMandatory && (
                          <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 text-[9px] font-bold">
                            إلزامي
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 opacity-90 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => handleCopy(item.id, `[${item.code} - ${item.clauseNumber}]\n${item.clauseTitle || item.titleAr}\n${item.summaryText || item.officialTextAr}`)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                          title="نسخ نص البند"
                        >
                          <span className="text-xs font-bold">✓</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveClauseItem(item.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                          title="حذف من المفضلة"
                        >
                          <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                        </button>
                      </div>
                    </div>

                    <h4 className="font-bold text-white text-xs">{item.clauseTitle || item.titleAr}</h4>
                    <p className="text-slate-300 text-[11px] leading-relaxed line-clamp-2">
                      {item.summaryText || item.officialTextAr}
                    </p>

                    <div className="pt-2 flex items-center justify-between border-t border-slate-800/80">
                      <span className="text-[10px] text-slate-500">{item.savedAt}</span>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectClause(item.clauseNumber);
                          onClose();
                        }}
                        className="text-[11px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1"
                      >
                        <span>{language === 'ar' ? 'عرض تفاصيل البند' : 'View Full Clause'}</span>
                        
                      </button>
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {activeTab === 'observations' && (
            <>
              {favoriteObservations.length === 0 ? (
                <div className="text-center py-16 text-slate-500 space-y-2">
                  
                  <p>{language === 'ar' ? 'لا توجد ملاحظات أو قوالب محفوظة.' : 'No saved observations yet.'}</p>
                </div>
              ) : (
                favoriteObservations.map((obs) => (
                  <div
                    key={obs.id}
                    className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-sky-500/30 transition-all space-y-2 group"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          obs.severity === 'critical'
                            ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {obs.severity === 'critical' ? 'حرج جداً' : 'متوسط'}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopy(obs.id, `${obs.title}\nمرجع الكود: ${obs.sbcCodeReference || obs.sbcClauseRef || ''}\nطريقة المعالجة:\n${obs.rectificationMethod || obs.recommendedMethod || ''}`)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                          title="نسخ الملاحظة"
                        >
                          <span className="text-xs font-bold">✓</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveObsItem(obs.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                          title="حذف"
                        >
                          <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                        </button>
                      </div>
                    </div>

                    <h4 className="font-bold text-white text-xs">{obs.title}</h4>
                    <p className="text-slate-400 text-[11px]">
                      <span className="font-semibold text-slate-300">خطة الإصلاح: </span>
                      {obs.rectificationMethod || obs.recommendedMethod}
                    </p>
                  </div>
                ))
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-900 border-t border-slate-800 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            {language === 'ar' ? 'المفضلة محفوظة تلقائياً في جلسة عملك' : 'Favorites automatically persisted'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
          >
            {language === 'ar' ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
