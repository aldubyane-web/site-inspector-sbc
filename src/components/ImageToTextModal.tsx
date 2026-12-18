import React, { useState } from 'react';

import { useI18n } from '../i18n';
import { prepareMediaForGeminiVision } from '../utils/imageOptimizer';
import { extractImageToTextDirect } from '../services/geminiBrowserEngine';
import { getFriendlyServerAiErrorMessage } from '../services/geminiDirectClient';

interface ExtractedTable {
  tableName: string;
  headers: string[];
  rows: string[][];
  markdownTable?: string;
}

interface ImageToTextResult {
  summary: string;
  rawText: string;
  tables: ExtractedTable[];
  fieldNotes: string[];
  technicalData: {
    dimensionsOrDiameters?: string[];
    specifications?: string[];
    datesAndNumbers?: string[];
  };
  suggestedReportNote: string;
}

interface ImageToTextModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentSiteImage?: string | null;
  onApplyNotesToReport: (notesText: string) => void;
}

export const ImageToTextModal: React.FC<ImageToTextModalProps> = ({
  isOpen,
  onClose,
  currentSiteImage,
  onApplyNotesToReport,
}) => {
  const { language, dir } = useI18n();

  const [selectedImage, setSelectedImage] = useState<string | null>(currentSiteImage || null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [result, setResult] = useState<ImageToTextResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'tables' | 'notes' | 'raw'>('tables');

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setSelectedImage(dataUrl);
      setResult(null);
      setErrorMessage(null);
    };
    reader.readAsDataURL(file);
  };

  const handleExtractText = async () => {
    if (!selectedImage) return;

    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const prepared = await prepareMediaForGeminiVision(selectedImage, 1600, 0.9, false);
      const extracted = await extractImageToTextDirect({
        imageBase64: prepared.dataUrl,
        mimeType: prepared.mimeType,
        language,
      });

      const mappedResult: ImageToTextResult = {
        summary: extracted.summary || extracted.documentTitle,
        rawText: extracted.rawText,
        tables: (extracted.tables || []).map((tb, idx) => ({
          tableName: tb.title || (language === 'ar' ? `جدول رقم ${idx + 1}` : `Table #${idx + 1}`),
          headers: Array.isArray(tb.headers) ? tb.headers : [],
          rows: Array.isArray(tb.rows) ? tb.rows : [],
        })),
        fieldNotes: extracted.fieldNotes || [],
        technicalData: {
          specifications: extracted.sbcCodesDetected || [],
        },
        suggestedReportNote: extracted.summary || extracted.rawText.slice(0, 400),
      };

      setResult(mappedResult);
      if (mappedResult.tables.length > 0) {
        setActiveTab('tables');
      } else if (mappedResult.fieldNotes.length > 0) {
        setActiveTab('notes');
      } else {
        setActiveTab('raw');
      }
    } catch (err: any) {
      console.warn('Direct extraction error:', err);
      setErrorMessage(
        err?.message ||
          getFriendlyServerAiErrorMessage({
            status: err?.status || 500,
            serverMessage: err?.message,
            language,
          })
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleApplyToSiteReport = (text: string) => {
    onApplyNotesToReport(text);
    onClose();
  };

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-[#090f1d] border border-amber-500/35 rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-hidden shadow-2xl flex flex-col relative animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-[#0d162b] via-[#101b35] to-[#0d162b] border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  {language === 'ar' ? 'تحويل الصور إلى نصوص وجداول' : 'Image to Text & Table OCR'}
                </span>
                <span className="text-slate-500 text-xs">•</span>
                <span className="text-slate-400 text-xs font-mono">Gemini Vision OCR</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white font-serif tracking-tight">
                {language === 'ar'
                  ? 'قراءة وتفريغ الجداول والملاحظات الميدانية من الصور'
                  : 'Field Tables & Notes Optical Reader'}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-all cursor-pointer border border-slate-700"
            title={language === 'ar' ? 'إغلاق' : 'Close'}
          >
            <span className="text-base leading-none font-bold">×</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5 custom-scrollbar">
          {/* Top Image Selector & Trigger Bar */}
          <div className="p-4 rounded-2xl bg-[#0e172a] border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4 w-full md:w-auto">
              {/* Image Preview Thumbnail */}
              <div className="w-20 h-20 rounded-xl bg-slate-900 border border-slate-700 overflow-hidden shrink-0 flex items-center justify-center relative">
                {selectedImage ? (
                  <img
                    src={selectedImage}
                    alt="Preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[10px] font-mono font-bold text-slate-500">IMG</span>
                )}
              </div>

              <div>
                <h4 className="text-sm font-bold text-white mb-1">
                  {language === 'ar' ? 'مصدر الصورة المستهدفة للقراءة' : 'Target Document Image'}
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed max-w-md">
                  {language === 'ar'
                    ? 'التقط أو ارفع صورة لجدول التسليح BBS، تذكرة خلطة خرسانية، كشف استلام، أو ملاحظات مكتوبة بخط اليد.'
                    : 'Select a structural schedule, BBS table, batch mix ticket, or handwritten field observation.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto justify-end flex-wrap">
              {currentSiteImage && selectedImage !== currentSiteImage && (
                <button
                  type="button"
                  onClick={() => setSelectedImage(currentSiteImage)}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition-all cursor-pointer"
                >
                  {language === 'ar' ? 'استخدام صورة الفحص' : 'Use Site Photo'}
                </button>
              )}

              <label className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition-all cursor-pointer">
                
                <span>{language === 'ar' ? 'رفع صورة من جهازك' : 'Upload Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={handleExtractText}
                disabled={!selectedImage || isProcessing}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 cursor-pointer disabled:opacity-50 active:scale-95 transition-all"
              >
                {isProcessing ? (
                  <>
                    
                    <span>{language === 'ar' ? 'جاري القراءة والتفريغ...' : 'Reading Tables...'}</span>
                  </>
                ) : (
                  <>
                    
                    <span>{language === 'ar' ? 'بدء قراءة وتفريغ الجداول' : 'Extract Tables & Text'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {errorMessage && (
            <div className="p-4 rounded-2xl bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={handleExtractText}
                disabled={!selectedImage || isProcessing}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-600/80 hover:bg-rose-500 text-white border border-rose-400/40 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer self-start sm:self-center transition-all duration-150 active:scale-[0.97] disabled:opacity-50"
              >
                
                <span>{language === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
              </button>
            </div>
          )}

          {/* Results Area */}
          {result && (
            <div className="space-y-4">
              {/* Summary Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#0d162b] to-[#121f3d] border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  
                  <div>
                    <span className="text-[10px] text-amber-300 font-bold uppercase tracking-wider block">
                      {language === 'ar' ? 'ملخص القراءة الآلية' : 'Optical OCR Summary'}
                    </span>
                    <h3 className="text-sm font-bold text-white">{result.summary}</h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleApplyToSiteReport(result.suggestedReportNote)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-black transition-all cursor-pointer self-end sm:self-auto shrink-0"
                >
                  
                  <span>{language === 'ar' ? 'إدراج في محضر الفحص الميداني' : 'Insert into Inspection Report'}</span>
                </button>
              </div>

              {/* Technical Badges */}
              {result.technicalData && (
                <div className="flex flex-wrap gap-2 text-xs">
                  {result.technicalData.dimensionsOrDiameters?.map((item, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-sky-950/60 border border-sky-500/40 text-sky-200 font-mono flex items-center gap-1"
                    >
                      
                      <span>{item}</span>
                    </span>
                  ))}
                  {result.technicalData.specifications?.map((item, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-amber-950/60 border border-amber-500/40 text-amber-200 font-bold flex items-center gap-1"
                    >
                      
                      <span>{item}</span>
                    </span>
                  ))}
                  {result.technicalData.datesAndNumbers?.map((item, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-purple-950/60 border border-purple-500/40 text-purple-200 font-mono flex items-center gap-1"
                    >
                      
                      <span>{item}</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Sub Navigation Tabs */}
              <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('tables')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    activeTab === 'tables'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  
                  <span>{language === 'ar' ? 'الجداول المستخرجة' : 'Extracted Tables'}</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/25">
                    {result.tables?.length || 0}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('notes')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    activeTab === 'notes'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  
                  <span>{language === 'ar' ? 'الملاحظات الميدانية' : 'Field Notes'}</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/25">
                    {result.fieldNotes?.length || 0}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('raw')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    activeTab === 'raw'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  
                  <span>{language === 'ar' ? 'النص الخام' : 'Raw Text'}</span>
                </button>
              </div>

              {/* Tab 1: Tables */}
              {activeTab === 'tables' && (
                <div className="space-y-4">
                  {result.tables && result.tables.length > 0 ? (
                    result.tables.map((table, tIdx) => (
                      <div
                        key={tIdx}
                        className="rounded-2xl bg-[#0b1224] border border-slate-800 overflow-hidden shadow-lg"
                      >
                        <div className="p-3.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
                          <h4 className="text-xs font-black text-amber-300 flex items-center gap-2">
                            
                            <span>{table.tableName || `جدول رقم ${tIdx + 1}`}</span>
                          </h4>

                          <button
                            type="button"
                            onClick={() =>
                              copyToClipboard(
                                table.markdownTable || JSON.stringify(table.rows),
                                `table-${tIdx}`
                              )
                            }
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-all cursor-pointer"
                          >
                            {copiedKey === `table-${tIdx}` ? (
                              <>
                                
                                <span className="text-emerald-300">تم النسخ</span>
                              </>
                            ) : (
                              <>
                                
                                <span>نسخ كـ Markdown</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-xs text-right">
                            <thead className="bg-[#0f172a] text-slate-300 border-b border-slate-800">
                              <tr>
                                {table.headers.map((h, hIdx) => (
                                  <th key={hIdx} className="p-3 font-bold text-slate-200">
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/80">
                              {table.rows.map((row, rIdx) => (
                                <tr
                                  key={rIdx}
                                  className="hover:bg-slate-800/40 transition-colors odd:bg-slate-950/30"
                                >
                                  {row.map((cell, cIdx) => (
                                    <td key={cIdx} className="p-3 text-slate-300 font-medium font-sans">
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-6 text-center text-slate-400 text-xs bg-[#0b1224] rounded-2xl border border-slate-800">
                      {language === 'ar'
                        ? 'لم يتم العثور على جداول صريحة في الصورة. تحقق من تبويب «الملاحظات الميدانية».'
                        : 'No explicit tables detected. Check the Field Notes tab.'}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Field Notes */}
              {activeTab === 'notes' && (
                <div className="space-y-2.5">
                  {result.fieldNotes && result.fieldNotes.length > 0 ? (
                    result.fieldNotes.map((note, nIdx) => (
                      <div
                        key={nIdx}
                        className="p-3.5 rounded-xl bg-[#0b1224] border border-slate-800 flex items-start justify-between gap-3 text-xs leading-relaxed text-slate-200"
                      >
                        <div className="flex items-start gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                            {nIdx + 1}
                          </span>
                          <p>{note}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleApplyToSiteReport(note)}
                          className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 hover:underline shrink-0 cursor-pointer"
                        >
                          {language === 'ar' ? '+ إدراج' : '+ Add'}
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="p-6 text-center text-slate-400 text-xs bg-[#0b1224] rounded-2xl border border-slate-800">
                      {language === 'ar' ? 'لا توجد ملاحظات منفصلة.' : 'No notes found.'}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: Raw Text */}
              {activeTab === 'raw' && (
                <div className="p-4 rounded-2xl bg-[#080d19] border border-slate-800 font-mono text-xs text-slate-300 leading-relaxed whitespace-pre-wrap relative">
                  <div className="flex justify-end mb-2">
                    <button
                      type="button"
                      onClick={() => copyToClipboard(result.rawText, 'raw-text')}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                    >
                      
                      <span>نسخ النص كاملاً</span>
                    </button>
                  </div>
                  {result.rawText}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 bg-[#080d1a] border-t border-slate-800 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            {language === 'ar'
              ? 'ميزة تحويل الصور إلى نصوص وجداول — مخصصة لـ مراقب الموقع الهندسي'
              : 'OCR Field Tables & Notes — Engineering Site Inspector'}
          </span>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all cursor-pointer"
          >
            {language === 'ar' ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
