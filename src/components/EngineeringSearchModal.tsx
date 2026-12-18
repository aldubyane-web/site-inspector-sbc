import React, { useState, useMemo } from 'react';

import { useI18n } from '../i18n';
import { SBC_MASTER_CLAUSES } from '../data/sbcKnowledge';
import { SBCFullClause } from '../types';

export interface SearchReferenceItem {
  clauseNumber: string;
  codeCategory: string;
  titleAr: string;
  titleEn?: string;
  chapter: string;
  isMandatory: boolean;
  officialTextAr: string;
  tolerancesAr: string;
  commonDefects?: string[];
  rectificationGuidance?: string;
  rawClause?: SBCFullClause;
}

interface EngineeringSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertClauseIntoNotes?: (clauseText: string) => void;
  onOpenClauseDetail?: (clause: SBCFullClause) => void;
}

export const EngineeringSearchModal: React.FC<EngineeringSearchModalProps> = ({
  isOpen,
  onClose,
  onInsertClauseIntoNotes,
  onOpenClauseDetail,
}) => {
  const { language, dir } = useI18n();

  const [query, setQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Extended reference data for comprehensive search
  const engineeringReferences = useMemo<SearchReferenceItem[]>(() => {
    // Combine SBC_MASTER_CLAUSES with additional key standards & American Code comparisons
    const base: SearchReferenceItem[] = Object.values(SBC_MASTER_CLAUSES).map((c) => ({
      clauseNumber: c.clauseNumber,
      codeCategory: c.category || 'structural_sbc304',
      titleAr: c.clauseTitleAr,
      titleEn: c.clauseTitleEn,
      chapter: c.chapter,
      isMandatory: c.isMandatory,
      officialTextAr: c.officialTextAr,
      tolerancesAr: c.tolerancesAr,
      commonDefects: c.commonViolations,
      rectificationGuidance: c.rectificationGuidance,
      rawClause: c,
    }));

    const americanAndExtraStandards: SearchReferenceItem[] = [
      {
        clauseNumber: 'ACI 318-19 Cl. 25.4',
        codeCategory: 'american_aci',
        titleAr: 'الكود الأمريكي ACI 318 - أطوال تراكب وصلات حديد التسليح (Lap Splices)',
        titleEn: 'ACI 318-19 Rebar Lap Splice Length Requirements',
        chapter: 'وصلات حديد التسليح ومناطق التكثيف',
        isMandatory: false,
        officialTextAr:
          'يحدد الكود الأمريكي ACI 318 معادلات حساب طول وصلات التراكب من الصنفين Class A و Class B بناءً على مقاومة الخرسانة f\'c وإجهاد خضوع الصلب fy وموقع الأسياخ. يُعتمد للمقارنة وضمان الجودة، بينما يظل كود SBC 304 هو المرجع الإلزامي الحاكم.',
        tolerancesAr: 'تفاوت موضع نهاية السيخ: ±25 مم.',
        commonDefects: ['تقليل طول الوصلة عن المحسوب', 'تنفيذ كافة الوصلات في نفس المقطع الحرج'],
        rectificationGuidance: 'إضافة أسياخ مساعدة لتعويض نقص طول التراكب طبقاً لموافقة الاستشاري.',
      },
      {
        clauseNumber: 'ACI 301-20 Cl. 5.3',
        codeCategory: 'american_aci',
        titleAr: 'الكود الأمريكي ACI 301 - ضوابط صب الخرسانة في الأجواء الحارة والرياح',
        titleEn: 'ACI 301 Specifications for Concrete Construction - Hot Weather',
        chapter: 'صب ومعالجة الخرسانة',
        isMandatory: false,
        officialTextAr:
          'مواصفات قياسية أمريكية تضبط حرارة الخرسانة ومعدل تبخر المياه السطحية بما لا يتجاوز 1.0 كجم/م²·ساعة، واستخدام الملدنات والمثبطات لحفظ قابلية التشغيل (Slump).',
        tolerancesAr: 'أقصى حرارة للخرسانة 35°م (مع الإلزام بـ 32°م في كود SBC السعودي).',
        commonDefects: ['الشك المبكر', 'شروخ الانكماش اللدن السطحية'],
        rectificationGuidance: 'استخدام الرذاذ المائي وأغطية الخيش الرطبة فور التسوية.',
      },
      {
        clauseNumber: 'ASTM C94 / SASO',
        codeCategory: 'specifications',
        titleAr: 'مواصفة الخرسانة الجاهزة واشتراطات تذاكر التوريد وزمن التفريغ',
        titleEn: 'Ready-Mixed Concrete Specifications & Discharge Time Limits',
        chapter: 'توريد وضبط جودة الخرسانة',
        isMandatory: true,
        officialTextAr:
          'يجب ألا يتجاوز زمن تفريغ خرسانة الشاحنة 90 دقيقة أو 300 دورة لحلة الخلاطة من لحظة إضافة ماء الخلط بمحطة الخلط المركزية، ما لم يُستخدم مثبط شك معتمد وموثق بتذكرة التوريد.',
        tolerancesAr: 'زمن التفريغ الأقصى: 90 دقيقة (أو 120 دقيقة مع المضافات المعتمدة).',
        commonDefects: ['تأخر الشاحنة في الموقع وتصلب الخرسانة جزئياً', 'إضافة ماء عشوائي بالموقع'],
        rectificationGuidance: 'رفض الشحنة فورا وإعادتها لمحطة الخلط إذا تجاوزت الزمن أو أضيف لها ماء.',
      },
      {
        clauseNumber: 'SBC 401 Cl. 401.7',
        codeCategory: 'roads_sbc401',
        titleAr: 'كود الطرق والأرصفة SBC 401 - تفاوتات مناسيب الإسفلت ونسب الدمك',
        titleEn: 'SBC 401 Highway Code - Pavement Levels & Compaction',
        chapter: 'طبقات الأساس والأسفلت',
        isMandatory: true,
        officialTextAr:
          'نسبة الدمك للطبقة السطحية الإسفلتية يجب ألا تقل عن 98% من كثافة مارشال المخبرية، والتفاوت في استواء السطح بالقدة 3 أمتار لا يتجاوز 3 مم للطبقة السطحية.',
        tolerancesAr: 'استواء السطح: 3 مم لكل 3 أمتار، ونسبة الدمك ≥ 98%.',
        commonDefects: ['انخفاض نسبة الدمك', 'تموجات بالسطح واحتجاز مياه الأمطار'],
        rectificationGuidance: 'إعادة الكشط وإعادة السفلتة للقطاعات المعيبة هندسياً.',
      },
    ];

    return [...base, ...americanAndExtraStandards];
  }, []);

  const categories = [
    { id: 'all', label: language === 'ar' ? 'جميع الكودات والمراجع' : 'All Codes' },
    { id: 'structural_sbc304', label: 'الخرسانة الإنشائية SBC 304' },
    { id: 'execution_sbc302', label: 'التنفيذ والشدات SBC 302' },
    { id: 'architectural_sbc201', label: 'المعماري العام SBC 201' },
    { id: 'roads_sbc401', label: 'الطرق والأرصفة SBC 401' },
    { id: 'american_aci', label: 'الكود الأمريكي ACI 318 / 301' },
    { id: 'specifications', label: 'المواصفات والتفاوتات' },
  ];

  const filteredReferences = useMemo(() => {
    return engineeringReferences.filter((item) => {
      // Category filter
      if (selectedCategory !== 'all') {
        if (selectedCategory === 'structural_sbc304' && !item.clauseNumber.includes('304') && item.codeCategory !== 'structural_sbc304') return false;
        if (selectedCategory === 'execution_sbc302' && !item.clauseNumber.includes('302') && item.codeCategory !== 'execution_sbc302') return false;
        if (selectedCategory === 'architectural_sbc201' && !item.clauseNumber.includes('201') && item.codeCategory !== 'architectural_sbc201') return false;
        if (selectedCategory === 'roads_sbc401' && !item.clauseNumber.includes('401') && item.codeCategory !== 'roads_sbc401') return false;
        if (selectedCategory === 'american_aci' && item.codeCategory !== 'american_aci') return false;
        if (selectedCategory === 'specifications' && item.codeCategory !== 'specifications') return false;
      }

      // Text query search
      if (!query.trim()) return true;
      const q = query.toLowerCase().trim();
      return (
        item.clauseNumber.toLowerCase().includes(q) ||
        item.titleAr.toLowerCase().includes(q) ||
        item.chapter.toLowerCase().includes(q) ||
        item.officialTextAr.toLowerCase().includes(q) ||
        (item.tolerancesAr && item.tolerancesAr.toLowerCase().includes(q))
      );
    });
  }, [engineeringReferences, query, selectedCategory]);

  if (!isOpen) return null;

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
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
        className="bg-[#090f1d] border border-amber-500/35 rounded-3xl max-w-4xl w-full h-[90vh] shadow-2xl flex flex-col relative animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-[#0d162b] via-[#101b35] to-[#0d162b] border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  {language === 'ar' ? 'البحث الهندسي السريع' : 'Fast Engineering Code Search'}
                </span>
                <span className="text-slate-500 text-xs">•</span>
                <span className="text-slate-400 text-xs font-mono">SBC & International</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white font-serif tracking-tight">
                {language === 'ar'
                  ? 'محرك البحث الهندسي لجلب المراجع والمواصفات الفنية'
                  : 'Engineering Standards & Specifications Engine'}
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

        {/* Search Bar Input */}
        <div className="p-4 sm:p-5 bg-[#0b1224] border-b border-slate-800 space-y-3">
          <div className="relative">
            
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                language === 'ar'
                  ? 'ابحث برقم البند (مثل 20.6.1)، أو الكلمة (تعشيش، غطاء خرساني، ACI 318، تباعد الكانات، صب في الحر)...'
                  : 'Search by clause number, keyword, tolerance, or American code...'
              }
              className="w-full bg-[#080d19] border border-slate-700 text-white rounded-2xl pr-12 pl-10 py-3.5 text-xs sm:text-sm focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 leading-relaxed font-sans placeholder-slate-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-sm font-bold cursor-pointer"
                aria-label="Clear"
              >
                ×
              </button>
            )}
          </div>

          {/* Category Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                    : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Results Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4 custom-scrollbar">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>
              {language === 'ar'
                ? `عُثر على (${filteredReferences.length}) مرجع وبند هندسي مطابق`
                : `Found (${filteredReferences.length}) matching specifications`}
            </span>
            <span className="text-amber-400 font-bold">
              {language === 'ar' ? 'كود البناء السعودي هو المرجع الحاكم' : 'SBC is Mandatory'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3.5">
            {filteredReferences.map((ref, idx) => {
              const uniqueId = `ref-${idx}`;
              const isMandatory = ref.isMandatory !== false;

              return (
                <div
                  key={idx}
                  className="p-4 sm:p-5 rounded-2xl bg-[#0b1224] border border-slate-800 hover:border-amber-500/40 transition-all shadow-md group"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-2.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono text-xs font-black">
                        {ref.clauseNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${
                          isMandatory
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                        }`}
                      >
                        {isMandatory
                          ? language === 'ar' ? 'إلزامي معتمد' : 'Mandatory'
                          : language === 'ar' ? 'مرجع مقارنة عالمي' : 'International Ref'}
                      </span>
                      <span className="text-xs text-slate-400 font-medium">{ref.chapter}</span>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      {onInsertClauseIntoNotes && (
                        <button
                          type="button"
                          onClick={() =>
                            onInsertClauseIntoNotes(
                              `[${ref.clauseNumber}] ${ref.titleAr}: ${ref.officialTextAr}`
                            )
                          }
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-all cursor-pointer"
                        >
                          
                          <span>{language === 'ar' ? 'إدراج بالتقرير' : 'Add to Report'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            `[${ref.clauseNumber}] ${ref.titleAr}\n${ref.officialTextAr}\nالتفاوتات: ${ref.tolerancesAr || ''}`,
                            uniqueId
                          )
                        }
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-all cursor-pointer"
                      >
                        {copiedId === uniqueId ? (
                          <>
                            
                            <span className="text-emerald-300">تم النسخ</span>
                          </>
                        ) : (
                          <>
                            
                            <span>نسخ البند</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <h3 className="text-sm font-black text-white mb-2 group-hover:text-amber-300 transition-colors">
                    {ref.titleAr}
                  </h3>

                  <p className="text-xs text-slate-300 leading-relaxed font-sans mb-3 bg-[#080d19] p-3 rounded-xl border border-slate-800/80">
                    {ref.officialTextAr}
                  </p>

                  {ref.tolerancesAr && (
                    <div className="p-2.5 rounded-xl bg-amber-950/30 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
                      
                      <div>
                        <span className="font-bold text-amber-300 block mb-0.5">
                          {language === 'ar' ? 'التفاوتات الهندسية المسموحة نظاماً:' : 'Allowable Tolerances:'}
                        </span>
                        <span>{ref.tolerancesAr}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 bg-[#080d1a] border-t border-slate-800 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            {language === 'ar'
              ? 'محرك البحث الهندسي السريع — مخصص لـ مراقب الموقع الهندسي'
              : 'Fast Engineering Standards Search — Engineering Site Inspector'}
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
