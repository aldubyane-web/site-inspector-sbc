import React, { useState, useEffect, useRef } from 'react';

import { useI18n } from '../i18n';
import {
  formatEngineeringNotesViaServer,
  getFriendlyServerAiErrorMessage,
  mapServerErrorCode,
} from '../services/geminiDirectClient';

interface FormattedVoiceReport {
  formalSummary: string;
  detectedElement: string;
  sbcClauseReference: string;
  severity: 'critical' | 'medium' | 'minor';
  rectificationAction: string;
  reportReadyText: string;
  originalSpoken: string;
}

interface VoiceNotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyVoiceNote: (formattedText: string) => void;
}

export const VoiceNotesModal: React.FC<VoiceNotesModalProps> = ({
  isOpen,
  onClose,
  onApplyVoiceNote,
}) => {
  const { language, dir } = useI18n();

  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [spokenTranscript, setSpokenTranscript] = useState<string>('');
  const [isFormatting, setIsFormatting] = useState<boolean>(false);
  const [formattedReport, setFormattedReport] = useState<FormattedVoiceReport | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [speechSupported, setSpeechSupported] = useState<boolean>(true);

  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    // Check Web Speech API support
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language === 'ar' ? 'ar-SA' : 'en-US';

    recognition.onresult = (event: any) => {
      let current = '';
      for (let i = 0; i < event.results.length; i++) {
        current += event.results[i][0].transcript;
      }
      setSpokenTranscript(current);
    };

    recognition.onerror = (event: any) => {
      console.warn('Speech recognition error:', event.error);
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, [language]);

  if (!isOpen) return null;

  const toggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
    } else {
      setSpokenTranscript('');
      setFormattedReport(null);
      try {
        recognitionRef.current?.start();
        setIsRecording(true);
      } catch (err) {
        console.warn('Recognition start failed:', err);
      }
    }
  };

  const handleFormatSpokenText = async (textToFormat?: string) => {
    const raw = (textToFormat || spokenTranscript).trim();
    if (!raw) return;

    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
    }

    setIsFormatting(true);
    setErrorMessage(null);

    try {
      const formatted = await formatEngineeringNotesViaServer({
        rawTranscription: raw,
        language,
      });
      setFormattedReport({
        ...formatted,
        originalSpoken: formatted.originalSpoken || raw,
      });
    } catch (err: any) {
      console.warn('Failed to format voice note:', err);
      setErrorMessage(
        getFriendlyServerAiErrorMessage({
          errorCode: err?.code,
          status: err?.status || 500,
          serverMessage: err?.message,
          language,
        })
      );
    } finally {
      setIsFormatting(false);
    }
  };

  const handleApply = (text: string) => {
    onApplyVoiceNote(text);
    onClose();
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Sample voice notes for quick testing
  const sampleVoiceNotes = [
    'أنا شايف في العمود C-03 تعشيش في الكعب بارتفاع 30 سم والحديد ظاهر ومفيش بسكوت كافي',
    'كمرة المحور 4 فيها زيادة في تباعد الكانات عن المخطط، واصلة لـ 25 سم بدلاً من 15 سم',
    'درجة حرارة الخرسانة الواصلة للموقع في الخلاطة 34 درجة مع رياح شديدة وغير مطابقة',
  ];

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-[#090f1d] border border-amber-500/35 rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-hidden shadow-2xl flex flex-col relative animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-[#0d162b] via-[#16122c] to-[#0d162b] border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">
                  {language === 'ar' ? 'تحويل الصوت إلى نص' : 'Voice to Text'}
                </span>
                <span className="text-slate-500 text-xs">•</span>
                <span className="text-slate-400 text-xs font-mono">Speech to Formal Report</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white font-serif tracking-tight">
                {language === 'ar'
                  ? 'تسجيل الملاحظات الميدانية صوتياً وتحويلها لتقارير'
                  : 'Voice Dictation to Engineering Reports'}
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
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1 custom-scrollbar">
          {/* Microphone Interactive Record Center */}
          <div className="p-6 rounded-3xl bg-gradient-to-b from-[#0e1628] to-[#090e1a] border border-slate-800 text-center flex flex-col items-center justify-center relative overflow-hidden">
            {/* Subtle recording ring only while recording */}
            {isRecording && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="w-28 h-28 rounded-full border-2 border-rose-500/40 animate-ping" />
              </div>
            )}

            <button
              type="button"
              onClick={toggleRecording}
              className={`w-20 h-20 rounded-full flex items-center justify-center shadow-xl transition-all duration-150 ease-out cursor-pointer hover:scale-105 active:scale-[0.97] relative z-10 ${
                isRecording
                  ? 'bg-rose-600 text-white ring-4 ring-rose-400/60'
                  : 'bg-gradient-to-tr from-purple-600 to-indigo-600 text-white hover:from-purple-500 hover:to-indigo-500'
              }`}
            >
              <span className="text-[11px] font-bold">MicOff</span>
            </button>

            <h3 className="text-sm font-bold text-white mt-4">
              {isRecording
                ? language === 'ar'
                  ? 'جاري الاستماع لصوتك وتسجيل الملاحظات الميدانية...'
                  : 'Listening to your field notes...'
                : language === 'ar'
                ? 'اضغط على الميكروفون لبدء التحدث وتسجيل الملاحظة'
                : 'Click to start voice recording'}
            </h3>

            <p className="text-xs text-slate-400 mt-1 max-w-md">
              {language === 'ar'
                ? 'تحدث براحتك بلهجتك الطبيعية أو باللغة الإنجليزية، وسيقوم النظام الذكي بإعادة صياغتها إلى لغة تقارير هندسية رسمية معتمدة وفق كود البناء السعودي.'
                : 'Speak naturally. Gemini will rephrase your field notes into formal engineering inspection clauses.'}
            </p>
          </div>

          {/* Quick Samples */}
          {!spokenTranscript && !formattedReport && (
            <div className="space-y-2">
              <span className="text-[11px] text-slate-400 font-bold block">
                {language === 'ar' ? 'أو جرّب إحدى الملاحظات الصوتية النموذجية:' : 'Or test a sample voice note:'}
              </span>
              <div className="space-y-1.5">
                {sampleVoiceNotes.map((sample, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSpokenTranscript(sample);
                      handleFormatSpokenText(sample);
                    }}
                    className="w-full text-right p-3 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-xs text-slate-300 hover:text-amber-300 border border-slate-800 transition-all flex items-center justify-between cursor-pointer"
                  >
                    <span>«{sample}»</span>
                    <span className="text-[11px] text-purple-400 shrink-0 font-bold">تحويل لتقرير ←</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Spoken Raw Transcript Input / Display */}
          {(spokenTranscript || isRecording) && (
            <div className="p-4 rounded-2xl bg-[#0b1224] border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-purple-300 flex items-center gap-1.5">
                  
                  <span>{language === 'ar' ? 'التفريغ الصوتي المباشر:' : 'Spoken Transcript:'}</span>
                </span>

                <button
                  type="button"
                  onClick={() => handleFormatSpokenText()}
                  disabled={!spokenTranscript.trim() || isFormatting}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-md cursor-pointer disabled:opacity-40 transition-all"
                >
                  {isFormatting ? (
                    <>
                      
                      <span>{language === 'ar' ? 'جاري الصياغة الهندسية...' : 'Formatting...'}</span>
                    </>
                  ) : (
                    <>
                      
                      <span>{language === 'ar' ? 'تحويل لتقرير رسمي معتمد' : 'Convert to Report'}</span>
                    </>
                  )}
                </button>
              </div>

              <textarea
                value={spokenTranscript}
                onChange={(e) => setSpokenTranscript(e.target.value)}
                rows={3}
                placeholder={language === 'ar' ? 'سيظهر كلامك المسجل هنا...' : 'Spoken words appear here...'}
                className="w-full bg-[#080d19] border border-slate-700 text-white text-xs rounded-xl p-3 focus:outline-none focus:border-purple-400 leading-relaxed font-sans"
              />
            </div>
          )}

          {errorMessage && (
            <div className="p-4 rounded-2xl bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => handleFormatSpokenText()}
                disabled={!spokenTranscript.trim() || isFormatting}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-600/80 hover:bg-rose-500 text-white border border-rose-400/40 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer self-start sm:self-center transition-all duration-150 active:scale-[0.97] disabled:opacity-50"
              >
                
                <span>{language === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
              </button>
            </div>
          )}

          {/* Structured Engineering Report Output */}
          {formattedReport && (
            <div className="p-5 rounded-2xl bg-gradient-to-br from-[#0c1527] to-[#121c35] border border-emerald-500/40 space-y-4 animate-in fade-in duration-300">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  
                  <div>
                    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">
                      {language === 'ar' ? 'التقرير الهندسي المعتمد المحول' : 'Formatted Official Report'}
                    </span>
                    <h4 className="text-sm font-black text-white">{formattedReport.formalSummary}</h4>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                    formattedReport.severity === 'critical'
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  }`}
                >
                  {formattedReport.severity === 'critical' ? 'حرج - إيقاف فوري' : 'ملاحظة متوسطة'}
                </span>
              </div>

              {/* Elements & SBC Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">العنصر المرصود:</span>
                  <span className="font-bold text-slate-200 mt-0.5 block">{formattedReport.detectedElement}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">مرجع كود البناء السعودي:</span>
                  <span className="font-bold text-sky-300 mt-0.5 block">{formattedReport.sbcClauseReference}</span>
                </div>
              </div>

              {/* Formal Text */}
              <div className="p-3.5 rounded-xl bg-[#080d19] border border-slate-700/80 text-xs text-slate-200 leading-relaxed font-sans">
                <span className="text-[10px] font-bold text-amber-400 block mb-1">
                  نص التقرير المعتمد للإدراج:
                </span>
                {formattedReport.reportReadyText}
              </div>

              {/* Rectification */}
              <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/30 text-xs text-amber-200">
                <span className="font-bold block mb-0.5">الإجراء الهندسي المطلوب فورا:</span>
                <span>{formattedReport.rectificationAction}</span>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => handleCopy(formattedReport.reportReadyText)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all cursor-pointer"
                >
                  {copied ? (
                    <>
                      
                      <span className="text-emerald-300">تم النسخ</span>
                    </>
                  ) : (
                    <>
                      
                      <span>نسخ النص</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleApply(formattedReport.reportReadyText)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shadow-md transition-all cursor-pointer"
                >
                  
                  <span>{language === 'ar' ? 'إدراج في محضر تقرير الفحص' : 'Insert into Inspection Report'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 bg-[#080d1a] border-t border-slate-800 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            {language === 'ar'
              ? 'ميزة تحويل الصوت إلى نص وتقارير مكتوبة — مخصصة لـ مراقب الموقع الهندسي'
              : 'Voice to Text Site Dictation — Engineering Site Inspector'}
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
