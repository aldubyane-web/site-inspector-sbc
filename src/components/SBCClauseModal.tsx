import React, { useState } from 'react';

import { SBCFullClause } from '../types';
import { useI18n } from '../i18n';

interface SBCClauseModalProps {
  isOpen: boolean;
  onClose: () => void;
  clause: SBCFullClause | null;
  onToggleFavorite?: (clause: SBCFullClause) => void;
  isFavorite?: boolean;
}

export const SBCClauseModal: React.FC<SBCClauseModalProps> = ({
  isOpen,
  onClose,
  clause,
  onToggleFavorite,
  isFavorite = false,
}) => {
  const { language, dir, t } = useI18n();
  const [copied, setCopied] = useState<boolean>(false);

  if (!isOpen || !clause) return null;

  const handleCopy = () => {
    const textToCopy = `[${clause.code} - ${clause.clauseNumber}]\n${clause.clauseTitleAr}\n\nالنص النظامي المعتمد:\n${clause.officialTextAr}\n\nالتفاوت المسموح:\n${clause.tolerancesAr}\n\nمستوى الإلزام: ${clause.isMandatory ? 'إلزامي نظاماً (Mandatory)' : 'توصية استرشادية (Recommendation)'}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-[#0f172a] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-indigo-950/50 to-slate-900 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-orange-500/20 text-orange-300 font-mono font-bold text-xs border border-orange-500/30">
                  {clause.code}
                </span>
                <span className="text-xs text-slate-400 font-mono">{clause.clauseNumber}</span>
                {clause.isMandatory ? (
                  <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 font-bold text-[11px] border border-red-500/40 flex items-center gap-1">
                    
                    {language === 'ar' ? 'إلزامي نظاماً' : 'Statutory / Mandatory'}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-bold text-[11px] border border-blue-500/40 flex items-center gap-1">
                    
                    {language === 'ar' ? 'توصية استرشادية' : 'Recommendation'}
                  </span>
                )}
              </div>
              <h3 className="text-base font-bold text-white mt-1 leading-snug">
                {language === 'ar' ? clause.clauseTitleAr : clause.clauseTitleEn}
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <span className="text-base leading-none font-bold">×</span>
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-5 text-sm">
          {/* Chapter badge */}
          <div className="text-xs text-slate-400 flex items-center gap-2 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800/80">
            <span className="font-semibold text-slate-300">{clause.codeNameAr}</span>
            <span>•</span>
            <span>{clause.chapter}</span>
          </div>

          {/* Highlighted Grounding Section */}
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200">
            <div className="flex items-center gap-2 font-bold text-xs text-amber-400 mb-1.5">
              
              <span>{language === 'ar' ? 'الفقرة المستند إليها في القرار الهندسي:' : 'Key Grounding Provision:'}</span>
            </div>
            <p className="text-sm font-medium leading-relaxed bg-amber-950/40 p-2.5 rounded-lg border border-amber-500/20 text-amber-100">
              {clause.highlightedKeyTextAr}
            </p>
          </div>

          {/* Full Official Code Text */}
          <div>
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              
              {language === 'ar' ? 'النص الكامل والمعتمد من كود البناء السعودي:' : 'Official Certified Saudi Building Code Text:'}
            </h4>
            <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 text-slate-200 leading-relaxed font-sans whitespace-pre-line text-[13.5px]">
              {language === 'ar' ? clause.officialTextAr : clause.officialTextEn}
            </div>
          </div>

          {/* Engineering Tolerances */}
          <div>
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              
              {language === 'ar' ? 'التفاوتات الهندسية المسموحة (Allowable Tolerances):' : 'Allowable Engineering Tolerances:'}
            </h4>
            <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/30 text-emerald-200 text-xs leading-relaxed">
              {clause.tolerancesAr}
            </div>
          </div>

          {/* Common Defects & Rectification */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <h5 className="text-xs font-bold text-rose-400 mb-2 flex items-center gap-1.5">
                
                {language === 'ar' ? 'أبرز المخالفات الميدانية:' : 'Common Site Violations:'}
              </h5>
              <ul className="space-y-1.5 text-xs text-slate-300">
                {clause.commonViolations.map((v, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-rose-400 text-xs">•</span>
                    <span>{v}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <h5 className="text-xs font-bold text-sky-400 mb-2 flex items-center gap-1.5">
                
                {language === 'ar' ? 'التوجيه التصحيحي المعتمد:' : 'Approved Rectification Plan:'}
              </h5>
              <p className="text-xs text-slate-300 leading-relaxed">
                {clause.rectificationGuidance}
              </p>
            </div>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="px-6 py-3.5 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(clause)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                  isFavorite
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                }`}
              >
                
                <span>
                  {isFavorite
                    ? language === 'ar'
                      ? 'محفوظ بالمفضلة '
                      : 'Favorited '
                    : language === 'ar'
                    ? 'أضف للمفضلة'
                    : 'Add to Favorites'}
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 flex items-center gap-1.5 transition-all"
            >
              
              <span>{copied ? (language === 'ar' ? 'تم النسخ!' : 'Copied!') : (language === 'ar' ? 'نسخ نص البند' : 'Copy Clause Text')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white text-xs font-bold shadow-md hover:brightness-110 transition-all"
            >
              {t('closeBtn')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
