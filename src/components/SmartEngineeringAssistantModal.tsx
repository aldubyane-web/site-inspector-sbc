import React, { useState, useRef, useEffect } from 'react';

import { useI18n } from '../i18n';
import { prepareMediaForGeminiVision } from '../utils/imageOptimizer';
import { askEngineeringAssistantDirect } from '../services/geminiBrowserEngine';
import {
  AiProviderPreference,
  AiProviderStatus,
  OpenAIConnectionTestResult,
  getSavedAiProvider,
  subscribeAiProviderChange,
  fetchAiProviderStatus,
  testOpenAIConnection,
} from '../services/aiProviderPreference';
import { getFriendlyServerAiErrorMessage } from '../services/geminiDirectClient';

interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  siteImagePreview?: string;
  blueprintImagePreview?: string;
}

interface SmartEngineeringAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectName?: string;
  activeElement?: string;
  onInsertIntoNotes?: (text: string) => void;
}

export const SmartEngineeringAssistantModal: React.FC<SmartEngineeringAssistantModalProps> = ({
  isOpen,
  onClose,
  projectName = 'مشروع إنشائي',
  activeElement = 'أعمدة وكمرات خرسانية',
  onInsertIntoNotes,
}) => {
  const { language, dir } = useI18n();

  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome-1',
      role: 'assistant',
      content:
        language === 'ar'
          ? `مرحباً بك يا باشمهندس. أنا «المساعد الهندسي الذكي» لمنظومة مراقب الموقع الهندسي، مدعوم بالكامل عبر الخادم بمحرك Gemini وخبير معتمد في كود البناء السعودي (SBC) والمعايير العالمية (الكود الأمريكي ACI / ASTM / AISC).

يمكنك سؤالي فورياً أو إرفاق صورة الموقع والمخطط معاً للحصول على مقارنة دقيقة دون تخمين:
• اشتراطات صب الخرسانة في الأجواء الحارة والرياح ودرجات الحرارة القصوى.
• الحد الأدنى للغطاء الخرساني ومسافات تباعد أسياخ التسليح وأطوال وصلات التراكب (Splice Lengths).
• التفاوتات التنفيذية المسموحة نظاماً وضوابط فك الشدات الخشبية.
• مقارنة صورة الموقع الميدانية بالمخطط الهندسي واستخراج الملاحظات المباشرة.`
          : `Welcome Engineer. I am your Senior Engineering Assistant powered securely via Gemini, specialized in the Saudi Building Code (SBC) and international standards (ACI, ASTM, AISC). Attach a site photo and blueprint together or ask any code compliance question.`,
      timestamp: 'الآن',
    },
  ]);

  const [inputQuery, setInputQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [aiProvider, setAiProvider] = useState<AiProviderPreference>(() => getSavedAiProvider());
  const [aiProviderStatus, setAiProviderStatus] = useState<AiProviderStatus | null>(null);
  const [isTestingOpenAI, setIsTestingOpenAI] = useState<boolean>(false);
  const [openAITestResult, setOpenAITestResult] = useState<OpenAIConnectionTestResult | null>(null);
  const [lastFailedPayload, setLastFailedPayload] = useState<{
    query: string;
    siteImage: { dataUrl: string; mimeType: string; name: string } | null;
    blueprintImage: { dataUrl: string; mimeType: string; name: string } | null;
  } | null>(null);
  const [attachedSiteImage, setAttachedSiteImage] = useState<{ dataUrl: string; mimeType: string; name: string } | null>(null);
  const [attachedBlueprintImage, setAttachedBlueprintImage] = useState<{ dataUrl: string; mimeType: string; name: string } | null>(null);
  const siteFileInputRef = useRef<HTMLInputElement>(null);
  const blueprintFileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetchAiProviderStatus().then((status) => {
      if (active) setAiProviderStatus(status);
    });
    const unsubscribe = subscribeAiProviderChange((nextProvider) => {
      setAiProvider(nextProvider);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleTestOpenAI = async () => {
    if (isTestingOpenAI) return;
    setIsTestingOpenAI(true);
    setOpenAITestResult(null);
    const result = await testOpenAIConnection(language);
    setOpenAITestResult(result);
    if (result.ok) {
      fetchAiProviderStatus(true).then((s) => setAiProviderStatus(s));
    }
    setIsTestingOpenAI(false);
  };

  const handleImageFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'site' | 'blueprint'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const prepared = await prepareMediaForGeminiVision(file, 1600, 0.88, target === 'blueprint');
      const payload = { dataUrl: prepared.dataUrl, mimeType: prepared.mimeType, name: file.name };
      if (target === 'site') {
        setAttachedSiteImage(payload);
      } else {
        setAttachedBlueprintImage(payload);
      }
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!dataUrl) return;
        const payload = { dataUrl, mimeType: file.type || 'image/jpeg', name: file.name };
        if (target === 'site') {
          setAttachedSiteImage(payload);
        } else {
          setAttachedBlueprintImage(payload);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const quickPrompts = language === 'ar'
    ? [
        {
          label: 'صب الخرسانة في الأجواء الحارة',
          query: 'ما هي اشتراطات كود البناء السعودي SBC 304 لصب الخرسانة في الأجواء الحارة وسرعة الرياح القصوى المسموحة؟',
        },
        {
          label: 'الحد الأدنى للغطاء الخرساني',
          query: 'ما هو سمك الغطاء الخرساني (Concrete Cover) الإلزامي في القواعد ورقاب الأعمدة والكمرات وفق SBC 304؟',
        },
        {
          label: 'مدة فك الشدات الخشبية',
          query: 'كم المدة الزمنية النظامية لفك الشدات الخشبية وقوالب الكمرات والأسقف الخرسانية والكوابيل وفق SBC 302؟',
        },
        {
          label: 'مقارنة SBC 304 مع ACI 318',
          query: 'ما الفرق بين اشتراطات كود البناء السعودي SBC 304 والكود الأمريكي ACI 318 في أطوال وصلات تراكب حديد التسليح؟',
        },
        {
          label: 'معالجة التعشيش الخرساني',
          query: 'ما هي الطريقة الهندسية المعتمدة لمعالجة التعشيش الخرساني النافذ وانكشاف حديد التسليح بالعمود قبل إذن الصب؟',
        },
        {
          label: 'اشتراطات البلدورات والأرصفة',
          query: 'ما هي متطلبات كود الطرق SBC 401 للظهر الخرساني الساند (Haunching) لخط البلدورات ونسب الدمك؟',
        },
      ]
    : [
        {
          label: 'Hot Weather Concreting',
          query: 'What are the Saudi Building Code (SBC 304) requirements for hot weather concreting and maximum allowable wind speed / evaporation rate?',
        },
        {
          label: 'Minimum Concrete Cover',
          query: 'What is the mandatory minimum concrete cover for footings, column necks, and beams under SBC 304?',
        },
        {
          label: 'Formwork Stripping Times',
          query: 'What are the mandatory formwork stripping times for beams, slabs, and cantilevers under SBC 302?',
        },
        {
          label: 'SBC 304 vs ACI 318',
          query: 'How do Saudi Building Code (SBC 304) and ACI 318 compare for reinforcement lap splice lengths?',
        },
        {
          label: 'Honeycombing Repair Plan',
          query: 'What is the approved corrective action plan for deep structural honeycombing with exposed rebar prior to approval?',
        },
        {
          label: 'Curbstone & Haunching Specs',
          query: 'What are the SBC 401 road code requirements for concrete backing haunching behind curbstones and sub-base compaction?',
        },
      ];

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  }, [isOpen, messages]);

  if (!isOpen) return null;

  const handleSendMessage = async (queryToSend?: string) => {
    const text = (queryToSend || inputQuery).trim();
    const hasImages = Boolean(attachedSiteImage || attachedBlueprintImage);
    if ((!text && !hasImages) || isLoading) return;

    const currentSiteImg = attachedSiteImage;
    const currentBlueprintImg = attachedBlueprintImage;

    const displayUserText =
      text ||
      (language === 'ar'
        ? currentBlueprintImg
          ? 'تحليل صورة الموقع المرفقة ومقارنتها بالمخطط المرفق.'
          : 'تحليل صورة الموقع المرفقة وفق قواعد الفحص الميداني.'
        : currentBlueprintImg
        ? 'Analyze attached site photograph and compare with attached blueprint.'
        : 'Analyze attached site photograph under field inspection rules.');

    const userMsg: AssistantMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: displayUserText,
      timestamp: new Date().toLocaleTimeString(language === 'ar' ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit' }),
      siteImagePreview: currentSiteImg?.dataUrl,
      blueprintImagePreview: currentBlueprintImg?.dataUrl,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuery('');
    setAttachedSiteImage(null);
    setAttachedBlueprintImage(null);
    setIsLoading(true);

    try {
      const historyPayload = messages.slice(-5).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const data = await askEngineeringAssistantDirect({
        query: text,
        conversationHistory: historyPayload,
        projectContext: {
          projectName,
          element: activeElement,
          location: language === 'ar' ? 'المملكة العربية السعودية' : 'Kingdom of Saudi Arabia',
        },
        siteImageBase64: currentSiteImg?.dataUrl,
        siteImageMimeType: currentSiteImg?.mimeType,
        blueprintImageBase64: currentBlueprintImg?.dataUrl,
        blueprintImageMimeType: currentBlueprintImg?.mimeType,
        language,
      });

      setLastFailedPayload(null);
      const assistantMsg: AssistantMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: data.answer || (language === 'ar' ? 'تعذّر استخراج رد من المساعد الذكي.' : 'No response generated.'),
        timestamp: new Date().toLocaleTimeString(language === 'ar' ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setLastFailedPayload({
        query: text,
        siteImage: currentSiteImg,
        blueprintImage: currentBlueprintImg,
      });
      console.warn('Assistant call error:', err);
      const friendly =
        err?.message && err.message.length > 20
          ? err.message
          : getFriendlyServerAiErrorMessage({
              status: err?.status || 500,
              serverMessage: err?.message,
              language,
            });
      const errMsg: AssistantMessage = {
        id: `assistant-error-${Date.now()}`,
        role: 'assistant',
        content: friendly,
        timestamp: language === 'ar' ? 'الآن' : 'Now',
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (content: string, id: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-[#090f1d] border border-amber-500/35 rounded-3xl max-w-3xl w-full h-[90vh] shadow-2xl flex flex-col relative animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-[#0d162b] via-[#121f3a] to-[#0d162b] border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            
            <div>
              <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                  {language === 'ar' ? 'مساعد ذكي (Gemini)' : 'AI Assistant (Gemini)'}
                </span>
                <span className="text-slate-500 text-xs">•</span>
                <span className="text-emerald-400 text-[10px] font-mono font-bold">SBC & ACI Expert</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white font-serif">
                {language === 'ar'
                  ? 'المساعد الهندسي الذكي للكودات والمعايير'
                  : 'Engineering Codes & Standards Assistant'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-black font-mono">
              Gemini ({aiProviderStatus?.geminiModel || 'gemini-4-hydrogen'})
            </span>

            <button
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-all cursor-pointer border border-slate-700"
              title={language === 'ar' ? 'إغلاق' : 'Close'}
            >
              <span className="text-base leading-none font-bold">×</span>
            </button>
          </div>
        </div>

        {/* Gemini Engine Status + Live Connection Verification */}
        <div className="px-4 py-2 bg-[#0a1222] border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] text-slate-300 font-bold">
              {aiProviderStatus && !aiProviderStatus.geminiConfigured
                ? language === 'ar'
                  ? 'مفتاح VITE_GEMINI_API_KEY غير مضاف في بيئة البناء.'
                  : 'VITE_GEMINI_API_KEY is not configured in build environment.'
                : aiProviderStatus?.geminiConfigured
                ? language === 'ar'
                  ? `Gemini متصل مباشرة من المتصفح (${aiProviderStatus.geminiModel})`
                  : `Gemini connected directly in browser (${aiProviderStatus.geminiModel})`
                : language === 'ar'
                ? 'الاتصال الذكي يتم مباشرة من المتصفح عبر Gemini'
                : 'AI connectivity runs directly in browser via Gemini'}
            </span>
            {openAITestResult && (
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                  openAITestResult.ok
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                }`}
              >
                {openAITestResult.message}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleTestOpenAI}
            disabled={isTestingOpenAI}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 text-[10px] font-black transition-all cursor-pointer disabled:opacity-50"
          >
            
            <span>
              {isTestingOpenAI
                ? language === 'ar'
                  ? 'جاري الاختبار...'
                  : 'Testing...'
                : language === 'ar'
                ? 'اختبار اتصال Gemini'
                : 'Test Gemini'}
            </span>
          </button>
        </div>

        {/* Quick Prompts Ribbon */}
        <div className="px-4 py-2.5 bg-[#0b1324] border-b border-slate-800/80 overflow-x-auto no-scrollbar flex items-center gap-2 shrink-0">
          <span className="text-[11px] text-slate-400 font-bold whitespace-nowrap flex items-center gap-1">
            
            <span>{language === 'ar' ? 'استفسارات شائعة:' : 'Quick Prompts:'}</span>
          </span>
          {quickPrompts.map((qp, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSendMessage(qp.query)}
              className="px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-amber-950 text-slate-300 hover:text-amber-200 border border-slate-700 text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer hover:border-amber-500/40"
            >
              {qp.label}
            </button>
          ))}
        </div>

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 custom-scrollbar">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${
                msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                  msg.role === 'user'
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : 'bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-md'
                }`}
              >
                {msg.role === 'user' ? 'م' : 'AI'}
              </div>

              <div
                className={`max-w-[85%] rounded-2xl p-4 text-xs sm:text-[13px] leading-relaxed relative group ${
                  msg.role === 'user'
                    ? 'bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/40 text-slate-100'
                    : 'bg-[#0f172a] border border-slate-800 text-slate-200 shadow-lg'
                }`}
              >
                {(msg.siteImagePreview || msg.blueprintImagePreview) && (
                  <div className="flex flex-wrap gap-2 mb-2.5">
                    {msg.siteImagePreview && (
                      <div className="relative rounded-xl overflow-hidden border border-amber-400/40 bg-slate-950/60 p-1">
                        <img src={msg.siteImagePreview} alt="صورة الموقع" className="h-20 w-24 object-cover rounded-lg" />
                        <span className="block text-[9px] text-amber-300 font-bold text-center mt-0.5">صورة الموقع</span>
                      </div>
                    )}
                    {msg.blueprintImagePreview && (
                      <div className="relative rounded-xl overflow-hidden border border-emerald-400/40 bg-slate-950/60 p-1">
                        <img src={msg.blueprintImagePreview} alt="صورة المخطط" className="h-20 w-24 object-cover rounded-lg" />
                        <span className="block text-[9px] text-emerald-300 font-bold text-center mt-0.5">صورة المخطط</span>
                      </div>
                    )}
                  </div>
                )}
                <div className="whitespace-pre-wrap font-sans">{msg.content}</div>

                {msg.role === 'assistant' && (
                  <div className="flex items-center justify-between border-t border-slate-800/80 mt-3 pt-2.5 text-[11px] text-slate-400">
                    <span className="font-mono text-[10px] text-slate-500">كود البناء السعودي SBC</span>

                    <div className="flex items-center gap-2 flex-wrap">
                      {msg.id.startsWith('assistant-error-') && lastFailedPayload && (
                        <button
                          type="button"
                          onClick={() => {
                            if (lastFailedPayload.siteImage) setAttachedSiteImage(lastFailedPayload.siteImage);
                            if (lastFailedPayload.blueprintImage) setAttachedBlueprintImage(lastFailedPayload.blueprintImage);
                            handleSendMessage(lastFailedPayload.query);
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white border border-rose-400/40 font-bold transition-all duration-150 active:scale-[0.97] cursor-pointer"
                        >
                          
                          <span>{language === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
                        </button>
                      )}

                      {onInsertIntoNotes && (
                        <button
                          type="button"
                          onClick={() => onInsertIntoNotes(msg.content)}
                          className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-bold transition-all cursor-pointer"
                        >
                          
                          <span>{language === 'ar' ? 'إدراج في التقرير' : 'Add to Report'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCopy(msg.content, msg.id)}
                        className="flex items-center gap-1 text-slate-400 hover:text-amber-300 font-bold transition-all cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <>
                            
                            <span className="text-emerald-300">تم النسخ</span>
                          </>
                        ) : (
                          <>
                            
                            <span>نسخ</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-3">
              
              <div className="p-3.5 rounded-2xl bg-[#0f172a] border border-slate-800 text-slate-300 text-xs flex items-center gap-2">
                
                <span>{language === 'ar' ? 'جاري البحث والتحقق من بنود كود البناء السعودي والإجابة...' : 'Checking Saudi Building Code and preparing response...'}</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Query Input + Site/Blueprint Photo Attachments */}
        <div className="p-3 sm:p-4 bg-[#080d1a] border-t border-slate-800 space-y-2.5">
          {(attachedSiteImage || attachedBlueprintImage) && (
            <div className="flex flex-wrap items-center gap-2">
              {attachedSiteImage && (
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-amber-950/50 border border-amber-500/40 text-[11px] text-amber-200">
                  <img src={attachedSiteImage.dataUrl} alt="صورة موقع" className="w-7 h-7 rounded-md object-cover" />
                  <span className="truncate max-w-[140px] font-bold">{language === 'ar' ? 'صورة موقع:' : 'Site:'} {attachedSiteImage.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachedSiteImage(null)}
                    className="text-rose-400 hover:text-rose-300 font-black cursor-pointer"
                  >
                    <span className="text-base leading-none font-bold">×</span>
                  </button>
                </div>
              )}
              {attachedBlueprintImage && (
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-[11px] text-emerald-200">
                  <img src={attachedBlueprintImage.dataUrl} alt="مخطط" className="w-7 h-7 rounded-md object-cover" />
                  <span className="truncate max-w-[140px] font-bold">{language === 'ar' ? 'مخطط:' : 'Blueprint:'} {attachedBlueprintImage.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachedBlueprintImage(null)}
                    className="text-rose-400 hover:text-rose-300 font-black cursor-pointer"
                  >
                    <span className="text-base leading-none font-bold">×</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              ref={siteFileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleImageFileSelect(e, 'site')}
              className="hidden"
            />
            <input
              ref={blueprintFileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleImageFileSelect(e, 'blueprint')}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => siteFileInputRef.current?.click()}
              className="px-3 py-3 rounded-2xl bg-slate-800/90 hover:bg-amber-950/80 text-amber-300 border border-amber-500/35 text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 shrink-0"
              title={language === 'ar' ? 'إرفاق صورة الموقع الميدانية للتحليل' : 'Attach Site Photo'}
            >
              
              <span className="inline">{language === 'ar' ? 'صورة موقع' : 'Site'}</span>
            </button>

            <button
              type="button"
              onClick={() => blueprintFileInputRef.current?.click()}
              className="px-3 py-3 rounded-2xl bg-slate-800/90 hover:bg-emerald-950/80 text-emerald-300 border border-emerald-500/35 text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 shrink-0"
              title={language === 'ar' ? 'إرفاق صورة المخطط للمقارنة مع الواقع' : 'Attach Blueprint'}
            >
              
              <span className="inline">{language === 'ar' ? 'مخطط' : 'Blueprint'}</span>
            </button>

            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder={
                language === 'ar'
                  ? 'أرفق صورة موقع (+ مخطط اختياري) أو اسأل عن بند في كود البناء السعودي...'
                  : 'Attach site photo (+ optional blueprint) or ask about SBC...'
              }
              className="flex-1 bg-[#0e172a] border border-slate-700 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition-all font-sans"
            />

            <button
              type="submit"
              disabled={(!inputQuery.trim() && !attachedSiteImage && !attachedBlueprintImage) || isLoading}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-md shadow-amber-500/20 cursor-pointer disabled:opacity-40 transition-all flex items-center gap-1.5 shrink-0"
            >
              <span>{language === 'ar' ? 'إرسال' : 'Send'}</span>
              
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
