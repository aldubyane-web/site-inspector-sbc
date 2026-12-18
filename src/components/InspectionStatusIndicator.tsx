import React, { useState, useEffect } from 'react';

import { SavedInspectionRecord, InspectionResult, StructuralElementType } from '../types';
import { useI18n } from '../i18n';

export type InspectionStatusType = 'idle' | 'analyzing' | 'completed' | 'failed';

interface InspectionStatusIndicatorProps {
  status: InspectionStatusType;
  progressStep?: number;
  completedAt?: string | null;
  errorMessage?: string | null;
  activeResult?: InspectionResult | null;
  historyRecords: SavedInspectionRecord[];
  onRunInspection: () => void;
  onRetryInspection?: () => void;
  onLoadHistoryRecord: (record: SavedInspectionRecord) => void;
  onDeleteHistoryRecord: (id: string) => void;
  onOpenFullHistoryModal: () => void;
  onOpenReportModal?: () => void;
  targetElementType?: StructuralElementType;
}

export const InspectionStatusIndicator: React.FC<InspectionStatusIndicatorProps> = ({
  status,
  progressStep = 1,
  completedAt,
  errorMessage,
  activeResult,
  historyRecords,
  onRunInspection,
  onRetryInspection,
  onLoadHistoryRecord,
  onDeleteHistoryRecord,
  onOpenFullHistoryModal,
  onOpenReportModal,
  targetElementType,
}) => {
  const { language, dir } = useI18n();
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Timer for analyzing state
  useEffect(() => {
    let timer: any = null;
    if (status === 'analyzing') {
      setElapsedSeconds(0);
      timer = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      setElapsedSeconds(0);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [status]);

  // Filter history records
  const filteredHistory = historyRecords.filter((rec) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      rec.title?.toLowerCase().includes(q) ||
      rec.projectName?.toLowerCase().includes(q) ||
      rec.location?.toLowerCase().includes(q) ||
      rec.elementCategoryLabel?.toLowerCase().includes(q)
    );
  });

  // Steps configuration for analyzing phase
  const steps = language === 'ar' ? [
    { num: 1, title: 'المعايرة البصرية' },
    { num: 2, title: 'كشف العيوب والتسليح' },
    { num: 3, title: 'مطابقة كود SBC' },
    { num: 4, title: 'إعداد التقرير' },
  ] : [
    { num: 1, title: 'Visual Calibration' },
    { num: 2, title: 'Defect Detection' },
    { num: 3, title: 'SBC Compliance' },
    { num: 4, title: 'Report Generation' },
  ];

  return (
    <div
      dir={dir}
      className="rounded-2xl border bg-gradient-to-r from-[#0a1224] via-[#0c162c] to-[#0a1224] shadow-xl overflow-hidden mb-4 border-slate-700/80 transition-all duration-300"
    >
      {/* Top Banner: Status Header */}
      <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80">
        {/* Left Side: Status Badge & Description */}
        <div className="flex items-center gap-3 min-w-[240px]">
          {/* Status Indicator Block removed (clean text-only engineering indicator) */}

          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-400">
                {language === 'ar' ? 'مؤشر حالة الفحص الميداني:' : 'Inspection Status Indicator:'}
              </span>

              {/* Status Badge */}
              {status === 'analyzing' && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  <span>{language === 'ar' ? 'جاري التحليل' : 'Analyzing...'}</span>
                  <span className="font-mono text-[10px] text-amber-400 tabular-nums">({elapsedSeconds}s)</span>
                </span>
              )}
              {status === 'completed' && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>{language === 'ar' ? 'مكتمل' : 'Completed'}</span>
                </span>
              )}
              {status === 'failed' && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-500/20 text-rose-300 border border-rose-500/40 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                  <span>{language === 'ar' ? 'فشل' : 'Failed'}</span>
                </span>
              )}
              {status === 'idle' && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                  <span>{language === 'ar' ? 'جاهز للفحص' : 'Ready'}</span>
                </span>
              )}
            </div>

            {/* Dynamic Status Description / Context */}
            <p className="text-xs text-slate-200 mt-1">
              {status === 'analyzing' && (
                <span className="text-amber-200 flex items-center gap-1.5">
                  <span>{language === 'ar' ? 'جاري فحص العناصر الإنشائية ومطابقة اشتراطات كود البناء السعودي (SBC)...' : 'Analyzing structural elements against SBC code requirements...'}</span>
                </span>
              )}
              {status === 'completed' && (
                <span className="text-slate-300 flex items-center gap-2 flex-wrap">
                  <span>{language === 'ar' ? 'تم إنجاز الفحص بنجاح واعتماد نتائج المطابقة.' : 'Inspection completed successfully with code verification.'}</span>
                  {completedAt && (
                    <span className="text-[11px] text-emerald-400 font-mono flex items-center gap-1">
                      
                      <span>{completedAt}</span>
                    </span>
                  )}
                </span>
              )}
              {status === 'failed' && (
                <span className="text-rose-300">
                  {errorMessage || (language === 'ar' ? 'تعذر إتمام التحليل الهندسي، يرجى إعادة المحاولة أو التحقق من وضوح الصورة.' : 'Inspection failed. Please retry or check photo clarity.')}
                </span>
              )}
              {status === 'idle' && (
                <span className="text-slate-400">
                  {language === 'ar' ? 'جاهز لبدء الفحص. ارفع صورة الموقع أو اختر من النماذج ثم اضغط «فحص ومطابقة».' : 'Ready to inspect. Upload or select photo and run inspection.'}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Right Side: Quick Action Buttons & History Trigger */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Action on Fail: Retry button */}
          {status === 'failed' && (
            <button
              type="button"
              onClick={onRetryInspection || onRunInspection}
              className="min-h-[38px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all duration-150 ease-out shadow-md active:scale-[0.97] cursor-pointer"
            >
              
              <span>{language === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
            </button>
          )}

          {/* Action on Completed: View Report button */}
          {status === 'completed' && onOpenReportModal && (
            <button
              type="button"
              onClick={onOpenReportModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer"
            >
              
              <span>{language === 'ar' ? 'عرض التقرير' : 'View Report'}</span>
            </button>
          )}

          {/* If completed, show compliance score tag */}
          {status === 'completed' && activeResult && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-700 text-xs">
              <span className="text-slate-400 font-bold">{language === 'ar' ? 'الامتثال:' : 'Score:'}</span>
              <span
                className={`font-black font-mono px-1.5 py-0.5 rounded text-[11px] ${
                  activeResult.summary.complianceScore >= 85
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : activeResult.summary.complianceScore >= 70
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {activeResult.summary.complianceScore}%
              </span>
            </div>
          )}

          {/* Trigger to toggle History Drawer / Dropdown */}
          <button
            type="button"
            id="btn-toggle-inspection-history"
            onClick={() => setIsHistoryOpen((prev) => !prev)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border shadow-sm ${
              isHistoryOpen
                ? 'bg-purple-600 text-white border-purple-400 shadow-purple-500/30'
                : 'bg-slate-900/90 hover:bg-slate-800 text-purple-300 border-purple-500/40 hover:border-purple-400'
            }`}
            title={language === 'ar' ? 'عرض قائمة سجل الفحوصات والتقارير السابقة' : 'View previous inspections history list'}
          >
            
            <span>{language === 'ar' ? 'سجل الفحوصات السابقة' : 'Inspection History'}</span>
            <span className="px-1.5 py-0.2 rounded-full bg-purple-500/30 text-purple-200 text-[10px] font-mono font-bold">
              {historyRecords.length}
            </span>
            
          </button>
        </div>
      </div>

      {/* Progress Bar / Steps Bar during 'analyzing' state */}
      {status === 'analyzing' && (
        <div className="bg-[#09101f] px-4 py-3 border-b border-amber-500/20 animate-in fade-in duration-200">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-amber-300 font-bold flex items-center gap-1.5">
              
              <span>{language === 'ar' ? 'مراحل التحليل الآلي:' : 'Automated Analysis Phases:'}</span>
            </span>
            <span className="text-amber-400/80 font-mono text-[11px]">
              {Math.min(100, Math.max(25, progressStep * 25))}%
            </span>
          </div>

          {/* Animated Progress Bar */}
          <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800 mb-3">
            <div
              className="bg-gradient-to-r from-amber-500 via-orange-500 to-emerald-500 h-full transition-all duration-500 rounded-full"
              style={{ width: `${Math.min(100, Math.max(25, progressStep * 25))}%` }}
            />
          </div>

          {/* Stepper Dots & Labels */}
          <div className="grid grid-cols-4 gap-2 text-center">
            {steps.map((s) => {
              const isActive = progressStep === s.num;
              const isPast = progressStep > s.num;
              return (
                <div
                  key={s.num}
                  className={`p-1.5 rounded-lg border text-[11px] transition-all ${
                    isActive
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold scale-[1.02]'
                      : isPast
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 font-semibold'
                      : 'bg-slate-900/60 border-slate-800 text-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1">
                    {isPast ? (
                      <span className="text-[10px] font-bold text-emerald-400">✓</span>
                    ) : null}
                    <span className="truncate">{s.title}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 📜 قائمة بسجل الفحوصات السابقة (Collapsible History List)                  */}
      {/* ========================================================================= */}
      {isHistoryOpen && (
        <div className="bg-[#080d19] p-4 border-t border-purple-500/30 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              
              <h4 className="text-xs font-black text-white">
                {language === 'ar' ? 'سجل الفحوصات والتقارير الميدانية المحفوظة:' : 'Saved Previous Inspections:'}
              </h4>
              <span className="text-[10px] text-purple-300 font-mono bg-purple-950 px-2 py-0.5 rounded-full border border-purple-500/40">
                {historyRecords.length} {language === 'ar' ? 'فحص مسجل' : 'records'}
              </span>
            </div>

            {/* Actions: Search & Open Full History Modal */}
            <div className="flex items-center gap-2 flex-1 max-w-sm">
              <div className="relative flex-1">
                
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={language === 'ar' ? 'بحث في الفحوصات السابقة...' : 'Search past records...'}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl pr-8 pl-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-400"
                />
              </div>

              <button
                type="button"
                onClick={onOpenFullHistoryModal}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-900/60 hover:bg-purple-800 text-purple-200 border border-purple-500/40 text-xs font-bold transition-all whitespace-nowrap cursor-pointer"
                title={language === 'ar' ? 'فتح الأرشيف الكامل في نافذة تفصيلية' : 'Open Full Archive'}
              >
                
                <span>{language === 'ar' ? 'الأرشيف الشامل' : 'Full Modal'}</span>
              </button>
            </div>
          </div>

          {/* History Records List */}
          {filteredHistory.length === 0 ? (
            <div className="py-6 text-center border border-dashed border-slate-800 rounded-xl">
              
              <p className="text-xs text-slate-400 font-bold">
                {language === 'ar' ? 'لا توجد فحوصات تطابق البحث أو مسجلة بعد' : 'No previous inspections match your search'}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {language === 'ar' ? 'يتم حفظ أي فحص تلقائياً بمجرد إنجازه هنا للرجوع إليه في أي وقت' : 'Any completed inspection is automatically preserved here'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-72 overflow-y-auto pr-1">
              {filteredHistory.map((rec) => {
                const score = rec.complianceScore ?? rec.result?.summary?.complianceScore ?? 80;
                const statusLabel = rec.status || rec.overallStatus || rec.result?.summary?.overallStatus || (score >= 85 ? 'معتمد' : 'موافقة مشروطة');
                const isCompliant = score >= 85;
                const isConditional = score >= 70 && score < 85;

                return (
                  <div
                    key={rec.id}
                    className="p-3 rounded-xl bg-[#0b1222] border border-slate-800 hover:border-purple-500/50 transition-all flex flex-col justify-between group shadow-sm"
                  >
                    <div>
                      {/* Top row: Title and Date */}
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <h5 className="text-xs font-bold text-slate-100 line-clamp-1 group-hover:text-purple-300 transition-colors">
                          {rec.title || (language === 'ar' ? 'فحص إنشائي ميداني' : 'Field Inspection')}
                        </h5>
                        <span className="text-[10px] text-slate-400 font-mono whitespace-nowrap flex items-center gap-1">
                          
                          <span>{rec.dateFormatted || rec.timestamp.slice(0, 10)}</span>
                        </span>
                      </div>

                      {/* Project and Location */}
                      <p className="text-[11px] text-slate-400 line-clamp-1 mb-2">
                        {rec.projectName} • {rec.location}
                      </p>

                      {/* Status Badges & Score */}
                      <div className="flex items-center justify-between gap-1.5 mb-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border truncate ${
                            isCompliant
                              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                              : isConditional
                              ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                              : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                          }`}
                        >
                          {statusLabel}
                        </span>

                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-black font-mono border ${
                            isCompliant
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              : isConditional
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                              : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          }`}
                        >
                          {score}%
                        </span>
                      </div>
                    </div>

                    {/* Footer Actions: Recall Button & Delete */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                      <button
                        type="button"
                        onClick={() => onLoadHistoryRecord(rec)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-1 px-2.5 rounded-lg bg-purple-600/30 hover:bg-purple-600 text-purple-200 hover:text-white text-xs font-bold transition-all cursor-pointer active:scale-95"
                        title={language === 'ar' ? 'استرجاع هذا الفحص وعرض نتائجه في الواجهة' : 'Recall and view this inspection'}
                      >
                        
                        <span>{language === 'ar' ? 'استرجاع الفحص' : 'Load Inspection'}</span>
                      </button>

                      {confirmDeleteId === rec.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteHistoryRecord(rec.id);
                              setConfirmDeleteId(null);
                            }}
                            className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white border border-rose-400 transition-all cursor-pointer"
                            title={language === 'ar' ? 'تأكيد الحذف' : 'Confirm delete'}
                          >
                            <span className="text-xs font-bold">✓</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(null);
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-all cursor-pointer"
                            title={language === 'ar' ? 'إلغاء' : 'Cancel'}
                          >
                            <span className="text-base leading-none font-bold">×</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(rec.id);
                          }}
                          className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950 text-slate-500 hover:text-rose-400 border border-slate-800 hover:border-rose-700/60 transition-all cursor-pointer"
                          title={language === 'ar' ? 'حذف من السجل' : 'Delete'}
                        >
                          <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
