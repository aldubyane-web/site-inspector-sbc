import React, { useState } from 'react';

import { SavedInspectionRecord } from '../types';
import { useI18n } from '../i18n';
import { exportInspectionsCsv } from '../utils/exportUtils';

interface InspectionHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  historyRecords?: SavedInspectionRecord[];
  records?: SavedInspectionRecord[];
  onLoadRecord?: (record: SavedInspectionRecord) => void;
  onSelectRecord?: (record: SavedInspectionRecord) => void;
  onDeleteRecord?: (id: string) => void;
  onClearHistory?: () => void;
}

export const InspectionHistoryModal: React.FC<InspectionHistoryModalProps> = ({
  isOpen,
  onClose,
  historyRecords,
  records,
  onLoadRecord,
  onSelectRecord,
  onDeleteRecord = () => {},
  onClearHistory = () => {},
}) => {
  const effectiveRecords = records || historyRecords || [];
  const handleSelect = onSelectRecord || onLoadRecord || (() => {});
  const { language, dir, t } = useI18n();
  const [searchQuery, setSearchQuery] = useState<string>('');

  if (!isOpen) return null;

  const filtered = effectiveRecords.filter((rec) => {
    const q = searchQuery.toLowerCase();
    return (
      rec.title?.toLowerCase().includes(q) ||
      rec.projectName?.toLowerCase().includes(q) ||
      rec.location?.toLowerCase().includes(q) ||
      rec.elementCategoryLabel?.toLowerCase().includes(q)
    );
  });

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl bg-[#0b1020] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            
            <div>
              <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-300 font-bold text-xs border border-purple-500/30">
                {language === 'ar' ? 'سجل وأرشيف الفحوصات' : 'Inspection History Archive'}
              </span>
              <h3 className="text-base font-bold text-white mt-1">
                {language === 'ar'
                  ? 'سجل تقارير الفحص الميداني المحفوظة تلقائياً'
                  : 'Auto-Saved Field Inspection Records'}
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

        {/* Search & Actions Bar */}
        <div className="p-4 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={language === 'ar' ? 'بحث في السجل باسم المشروع أو العنصر الإنشائي...' : 'Search past inspections...'}
              className="w-full bg-slate-950 text-white text-xs ps-10 pe-4 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:border-purple-500"
            />
          </div>

          <div className="flex items-center gap-2">
            {effectiveRecords.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => exportInspectionsCsv(filtered, language)}
                  className="px-3 py-2 rounded-xl bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 text-xs font-bold border border-emerald-500/35 transition-all cursor-pointer"
                >
                  {language === 'ar' ? 'تصدير CSV' : 'Export CSV'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-2 rounded-xl bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 text-xs font-bold border border-amber-500/35 transition-all cursor-pointer"
                >
                  {language === 'ar' ? 'طباعة A4' : 'Print A4'}
                </button>
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="px-3.5 py-2 rounded-xl bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 text-xs font-bold border border-rose-500/30 flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <span>{language === 'ar' ? 'تفريغ السجل بالكامل' : 'Clear All History'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Archive List */}
        <div className="p-6 overflow-y-auto space-y-3 flex-1 text-xs">
          {filtered.length === 0 ? (
            <div className="text-center py-20 text-slate-500 space-y-3">
              
              <p className="text-sm font-semibold text-slate-400">
                {language === 'ar' ? 'لا توجد سجلات فحص سابقة مطابقة' : 'No matching inspection records'}
              </p>
              <p className="text-xs text-slate-600 max-w-sm mx-auto">
                {language === 'ar'
                  ? 'يتم حفظ كل عملية فحص جديدة تقوم بها تلقائياً في هذا الأرشيف لسهولة العودة إليها وإعادة تصديرها في أي وقت'
                  : 'Every inspection you run is automatically archived here for instant retrieval and re-export'}
              </p>
            </div>
          ) : (
            filtered.map((record) => (
              <div
                key={record.id}
                className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-purple-500/40 transition-all flex flex-wrap md:flex-nowrap items-center justify-between gap-4 group"
              >
                {/* Thumbnail & Main Info */}
                <div className="flex items-center gap-4 min-w-0">
                  {record.thumbnailUrl || record.result?.imageUrl || record.fullResult?.imageUrl ? (
                    <div className="w-16 h-16 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden shrink-0">
                      <img
                        src={record.thumbnailUrl || record.result?.imageUrl || record.fullResult?.imageUrl}
                        alt="Thumbnail"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : null}

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 font-bold text-[10px]">
                        {record.elementCategoryLabel || record.elementType || 'فحص إنشائي'}
                      </span>
                      <span className="text-slate-400 text-[11px] flex items-center gap-1">
                        
                        {record.timestamp || record.dateFormatted}
                      </span>
                    </div>

                    <h4 className="font-bold text-white text-sm truncate">
                      {record.title || record.projectName}
                    </h4>

                    <div className="flex items-center gap-3 text-slate-400 text-[11px]">
                      <span>{record.projectName}</span>
                      <span>•</span>
                      <span>{record.location}</span>
                    </div>
                  </div>
                </div>

                {/* Score & Defects Stats */}
                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-center">
                    <div
                      className={`text-base font-black ${
                        record.complianceScore >= 80
                          ? 'text-emerald-400'
                          : record.complianceScore >= 60
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {record.complianceScore}%
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {language === 'ar' ? 'نسبة الامتثال' : 'Compliance'}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(record.criticalCount ?? record.criticalDefectsCount ?? 0) > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 font-bold text-[10px] border border-red-500/30">
                        {record.criticalCount ?? record.criticalDefectsCount} حرج
                      </span>
                    )}
                    {(record.mediumCount ?? record.mediumDefectsCount ?? 0) > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold text-[10px] border border-amber-500/30">
                        {record.mediumCount ?? record.mediumDefectsCount} متوسط
                      </span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleSelect(record);
                        onClose();
                      }}
                      className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition-all"
                    >
                      <span>{language === 'ar' ? 'فتح واستعادة' : 'Open'}</span>
                      
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteRecord(record.id)}
                      className="p-2 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                      title={language === 'ar' ? 'حذف من السجل' : 'Delete'}
                    >
                      <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-900 border-t border-slate-800 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            {language === 'ar'
              ? `إجمالي الفحوصات المؤرشفة: ${effectiveRecords.length}`
              : `Total archived inspections: ${effectiveRecords.length}`}
          </span>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
          >
            {t('closeBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};
