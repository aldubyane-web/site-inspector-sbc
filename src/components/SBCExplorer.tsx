import React, { useState, useMemo } from 'react';

import { getSBCChapters } from '../data/sbcKnowledge';
import { SBCCodeChapter, SeverityLevel } from '../types';
import { useI18n } from '../i18n';
import { searchSbcDirect } from '../services/geminiBrowserEngine';
import { getFriendlyServerAiErrorMessage } from '../services/geminiDirectClient';
import { answerSbcQuestionLocally } from '../services/platformStore';

interface SBCExplorerProps {
  initialQuery?: string;
  onCreateNcrFromClause?: (payload: {
    code: string;
    clauseNumber: string;
    title: string;
    requirement: string;
    riskLevel?: SeverityLevel;
  }) => void;
}

export const SBCExplorer: React.FC<SBCExplorerProps> = ({
  initialQuery = '',
  onCreateNcrFromClause,
}) => {
  const { language, dir, t } = useI18n();
  const chapters = getSBCChapters(language);
  const [searchTerm, setSearchTerm] = useState<string>(initialQuery);
  const [searchScope, setSearchScope] = useState<'all' | 'current'>('all');
  const [selectedChapterCode, setSelectedChapterCode] = useState<string>(chapters[0].code);
  const [copiedClauseNum, setCopiedClauseNum] = useState<string | null>(null);
  const [aiQuery, setAiQuery] = useState<string>('');
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [isDemoAnswer, setIsDemoAnswer] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isAiSearching, setIsAiSearching] = useState<boolean>(false);

  React.useEffect(() => {
    if (initialQuery) {
      setSearchTerm(initialQuery);
      setSearchScope('all');
    }
  }, [initialQuery]);

  const selectedChapter =
    chapters.find((c) => c.code === selectedChapterCode) || chapters[0];

  // Flatten all clauses across all SBC chapters for instant global search
  const allSbcClauses = useMemo(() => {
    return chapters.flatMap((chapter) =>
      chapter.primaryClauses.map((clause) => ({
        ...clause,
        chapterCode: chapter.code,
        chapterNameAr: chapter.nameAr,
        chapterNameEn: chapter.nameEn,
        chapterIcon: chapter.icon,
      }))
    );
  }, [chapters]);

  // Filtered clauses based on search scope
  const displayClauses = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) {
      return selectedChapter.primaryClauses.map((c) => ({
        ...c,
        chapterCode: selectedChapter.code,
        chapterNameAr: selectedChapter.nameAr,
        chapterNameEn: selectedChapter.nameEn,
        chapterIcon: selectedChapter.icon,
      }));
    }

    const targetList =
      searchScope === 'all'
        ? allSbcClauses
        : selectedChapter.primaryClauses.map((c) => ({
            ...c,
            chapterCode: selectedChapter.code,
            chapterNameAr: selectedChapter.nameAr,
            chapterNameEn: selectedChapter.nameEn,
            chapterIcon: selectedChapter.icon,
          }));

    return targetList.filter(
      (c) =>
        c.number.toLowerCase().includes(term) ||
        c.title.toLowerCase().includes(term) ||
        c.requirement.toLowerCase().includes(term) ||
        c.tolerance.toLowerCase().includes(term) ||
        c.chapterCode.toLowerCase().includes(term) ||
        c.chapterNameAr.toLowerCase().includes(term) ||
        c.chapterNameEn.toLowerCase().includes(term) ||
        c.commonDefects.some((d) => d.toLowerCase().includes(term))
    );
  }, [searchTerm, searchScope, allSbcClauses, selectedChapter]);

  const handleCopyClause = (clauseNum: string, title: string, req: string) => {
    try {
      const textToCopy =
        language === 'ar'
          ? `مرجع كود البناء السعودي — ${clauseNum}: ${title}\nالاشتراط: ${req}`
          : `Saudi Building Code Reference — ${clauseNum}: ${title}\nRequirement: ${req}`;
      navigator.clipboard.writeText(textToCopy);
      setCopiedClauseNum(clauseNum);
      setTimeout(() => setCopiedClauseNum(null), 2200);
    } catch {
      // ignore
    }
  };

  const getChapterIcon = (iconName: string) => {
    switch (iconName) {
      case 'Building2':
        return ;
      case 'Flame':
        return ;
      case 'Zap':
        return ;
      case 'Layers':
        return ;
      case 'Compass':
        return ;
      case 'Home':
        return ;
      default:
        return ;
    }
  };

  const handleAskSBC = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!aiQuery.trim()) return;

    setIsAiSearching(true);
    setAiAnswer(null);
    setIsDemoAnswer(false);
    setAiError(null);

    try {
      const data = await searchSbcDirect({
        query: aiQuery,
        category: selectedChapter.code,
        language,
      });
      if (data?.answer) {
        setAiAnswer(data.answer);
        setIsDemoAnswer(false);
        return;
      }
      const localFallback = answerSbcQuestionLocally(aiQuery, selectedChapter.code, language);
      setAiAnswer(localFallback);
      setIsDemoAnswer(true);
    } catch (err: any) {
      console.warn('SBC direct search fallback activated:', err?.message || err);
      const localFallback = answerSbcQuestionLocally(aiQuery, selectedChapter.code, language);
      if (localFallback) {
        setAiAnswer(localFallback);
        setIsDemoAnswer(true);
        setAiError(null);
      } else {
        setAiError(
          err?.message ||
            getFriendlyServerAiErrorMessage({
              status: err?.status || 500,
              serverMessage: err?.message,
              language,
            })
        );
      }
    } finally {
      setIsAiSearching(false);
    }
  };

  const quickSearchPresets = [
    { label: language === 'ar' ? 'الغطاء الخرساني 20.6.1.3' : 'Cover 20.6.1.3', query: '20.6.1.3' },
    { label: language === 'ar' ? 'تكثيف الكانات 25.7.2' : 'Ties 25.7.2', query: '25.7.2' },
    { label: language === 'ar' ? 'معالجة الخرسانة 26.11' : 'Curing 26.11', query: '26.11' },
    { label: language === 'ar' ? 'التعشيش الخرساني 26.5.3' : 'Honeycombing', query: '26.5.3' },
    { label: language === 'ar' ? 'حرارة الصب 32°م (5.3)' : 'Hot Weather 32°C', query: '5.3' },
    { label: language === 'ar' ? 'اختبار الهبوط Slump' : 'Slump 6.1', query: '6.1' },
    { label: language === 'ar' ? 'المخططات والإشراف 104.3' : 'Supervision', query: '104.3' },
    { label: language === 'ar' ? 'فواصل الصب والتمدد' : 'Joints', query: language === 'ar' ? 'فواصل' : 'joint' },
    { label: 'SBC 304', query: 'SBC 304' },
    { label: 'SBC 302', query: 'SBC 302' },
    { label: 'SBC 303', query: 'SBC 303' },
  ];

  return (
    <div className="space-y-6 pb-16" dir={dir}>
      {/* Top Banner */}
      <div className="bg-[#0d1424]/95 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-800 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase mb-2">
              
              <span>{t('sbcDigitalLibrary')}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white font-serif">
              {t('sbcKnowledgeBaseTitle')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-2 max-w-2xl leading-relaxed">
              {t('sbcKnowledgeBaseDesc')}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start md:self-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
              
              <span>{language === 'ar' ? 'المرجع الرسمي والإلزامي' : 'Mandatory National Standard'}</span>
            </span>
          </div>
        </div>
      </div>

      {/* 🔍 حقل البحث السريع في المعايير وبنود كود البناء السعودي (SBC Quick Search Field) */}
      <div
        id="sbc-quick-search-section"
        className="bg-gradient-to-br from-[#0c1426] via-[#09101f] to-[#070b15] rounded-3xl p-5 sm:p-7 border border-amber-500/40 shadow-2xl space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
          <div className="flex items-center gap-3">
            
            <div>
              <h2 className="text-sm sm:text-base font-black text-white font-serif flex items-center gap-2 flex-wrap">
                <span>{language === 'ar' ? 'البحث السريع في بنود ومعايير كود البناء السعودي (SBC)' : 'Quick Search in SBC Clauses & Standards'}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                  {language === 'ar' ? 'وصول فوري للبنود' : 'Instant Clause Finder'}
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {language === 'ar'
                  ? 'اكتب رقم البند، اسم العنصر، أو الكلمة المفتاحية (مثال: 20.6.1.3، الغطاء، الكانات، الهبوط، 32°م، التعشيش)'
                  : 'Search by clause number, keyword or element (e.g., 20.6.1.3, cover, ties, slump, 32°C, curing)'}
              </p>
            </div>
          </div>

          {/* Scope Selector: All SBC Codes vs Current Chapter */}
          <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-xl border border-slate-800 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setSearchScope('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                searchScope === 'all'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {language === 'ar' ? 'جميع أكواد SBC' : 'All SBC Codes'}
            </button>
            <button
              type="button"
              onClick={() => setSearchScope('current')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                searchScope === 'current'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {selectedChapter.code}
            </button>
          </div>
        </div>

        {/* Big Search Input Field with Clear & Status */}
        <div className="relative">
          
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              searchScope === 'all'
                ? (language === 'ar'
                    ? 'ابحث في جميع بنود كود SBC: اكتب رقم البند (مثال 20.6.1.3) أو كلمة البحث...'
                    : 'Search all SBC clauses by number (e.g. 20.6.1.3) or keyword...')
                : (language === 'ar'
                    ? `ابحث داخل بنود كود ${selectedChapter.code} (${selectedChapter.nameAr})...`
                    : `Search inside ${selectedChapter.code}...`)
            }
            className="w-full bg-[#060a14] border-2 border-slate-700 focus:border-amber-400 text-white text-sm sm:text-base rounded-2xl ps-12 pe-12 py-3.5 shadow-inner focus:outline-none transition-all placeholder:text-slate-500"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute end-3.5 top-3.5 p-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-all cursor-pointer"
              title={language === 'ar' ? 'مسح البحث' : 'Clear search'}
            >
              <span className="text-base leading-none font-bold">×</span>
            </button>
          )}
        </div>

        {/* Quick Search Preset Tags (بنود سريعة بنقرة واحدة) */}
        <div className="space-y-2 pt-1">
          <div className="text-[11px] font-bold text-slate-400 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              
              <span>{language === 'ar' ? 'بنود شائعة للوصول السريع بنقرة واحدة:' : 'Popular Quick Access Clauses:'}</span>
            </span>
            {searchTerm && (
              <span className="text-amber-400 font-bold">
                {language === 'ar' ? `نتائج البحث: ${displayClauses.length} بند` : `${displayClauses.length} clauses found`}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {quickSearchPresets.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSearchTerm(preset.query)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  searchTerm === preset.query
                    ? 'bg-amber-500 text-slate-950 font-black shadow-md scale-105'
                    : 'bg-slate-900/90 text-slate-300 hover:bg-slate-800 hover:text-amber-300 border border-slate-800'
                }`}
              >
                <span>{preset.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Chapters Selection Strip (تظهر عندما لا يكون هناك بحث عام نشط أو لتصفح الأكواد) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {chapters.map((chapter) => {
          const isSelected = selectedChapterCode === chapter.code;
          return (
            <button
              key={chapter.code}
              onClick={() => {
                setSelectedChapterCode(chapter.code);
                if (searchScope === 'current') {
                  // Keep current code search in sync
                }
              }}
              className={`p-3.5 rounded-2xl border text-start transition-all flex flex-col justify-between cursor-pointer ${
                isSelected
                  ? 'bg-gradient-to-br from-amber-950/60 to-[#181933] text-white border-amber-500 shadow-lg shadow-amber-950/40 ring-1 ring-amber-400'
                  : 'bg-[#0d1424] text-slate-300 border-slate-800 hover:border-slate-700 hover:bg-slate-850'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-2">
                <span className="font-mono text-xs font-black text-amber-400">{chapter.code}</span>
              </div>
              <div>
                <div className="font-bold text-xs text-white line-clamp-1">
                  {language === 'ar' ? chapter.nameAr : chapter.nameEn}
                </div>
                <div
                  className={`text-[10px] font-sans line-clamp-1 ${
                    isSelected ? 'text-amber-300' : 'text-slate-500'
                  }`}
                >
                  {language === 'ar' ? chapter.nameEn : chapter.code}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Search Results or Selected Chapter Clauses Detail View */}
      <div className="bg-[#0d1424] rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl space-y-6">
        <div className="border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2 text-amber-400 text-xs font-bold font-mono uppercase mb-1">
            <span>{searchTerm ? (searchScope === 'all' ? (language === 'ar' ? 'نتائج البحث السريع الشامل' : 'Global Search Results') : selectedChapter.code) : selectedChapter.code}</span>
            <span className="text-slate-600">•</span>
            <span className="text-amber-300">{searchTerm ? (language === 'ar' ? `الاستعلام: "${searchTerm}"` : `Query: "${searchTerm}"`) : selectedChapter.nameEn}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white font-serif flex items-center gap-3">
            <span>
              {searchTerm
                ? (language === 'ar'
                    ? `البنود المطابقة للبحث السريع (${displayClauses.length})`
                    : `Matching Clauses (${displayClauses.length})`)
                : (language === 'ar' ? selectedChapter.nameAr : selectedChapter.nameEn)}
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
            {searchTerm
              ? (language === 'ar'
                  ? 'استعراض مباشر ومفصل للبنود المطابقة لاشتراطات كود البناء السعودي مع حدود التفاوت والعيوب الشائعة.'
                  : 'Direct review of matched clauses with code requirements, tolerances, and common defects.')
              : selectedChapter.description}
          </p>
        </div>

        {/* Clauses List */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-white text-sm">
              {language === 'ar' ? 'قائمة البنود الفنية' : 'Technical Clauses'} ({displayClauses.length}):
            </h3>
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="text-xs text-amber-400 hover:underline font-bold cursor-pointer"
              >
                {language === 'ar' ? 'إعادة تعيين وعرض كافة البنود' : 'Reset & show all clauses'}
              </button>
            )}
          </div>

          {displayClauses.length === 0 ? (
            <div className="p-8 text-center space-y-3 bg-[#080d19] rounded-2xl border border-slate-800">
              
              <div className="text-sm font-bold text-white">
                {language === 'ar'
                  ? `لم يتم العثور على بنود مطابقة لكلمة البحث "${searchTerm}"`
                  : `No clauses found matching "${searchTerm}"`}
              </div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {language === 'ar'
                  ? 'جرب البحث برقم البند مثل "20.6.1.3" أو اسم الكود "SBC 304" أو تفقد أحد البنود السريعة المقترحة أعلاه.'
                  : 'Try searching by clause number like "20.6.1.3" or code name like "SBC 304" or click a preset above.'}
              </p>
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400 transition-all cursor-pointer"
              >
                {language === 'ar' ? 'عرض جميع البنود' : 'Show all clauses'}
              </button>
            </div>
          ) : (
            displayClauses.map((clause, idx) => {
              const isCopied = copiedClauseNum === clause.number;
              return (
                <div
                  key={`${clause.chapterCode}-${clause.number}-${idx}`}
                  className="bg-[#080d19] rounded-2xl p-5 border border-slate-800 hover:border-slate-700 transition-all space-y-3.5 shadow-md"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      {/* Chapter Badge */}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedChapterCode(clause.chapterCode);
                          setSearchScope('current');
                        }}
                        className="font-mono text-xs font-bold bg-amber-500/15 text-amber-400 px-2.5 py-1 rounded-lg border border-amber-500/30 hover:bg-amber-500/25 transition-all cursor-pointer"
                        title={language === 'ar' ? `الانتقال إلى ${clause.chapterCode}` : `Jump to ${clause.chapterCode}`}
                      >
                        {clause.chapterCode}
                      </button>

                      {/* Clause Number */}
                      <span className="font-mono text-xs font-black bg-slate-900 text-white px-2.5 py-1 rounded-lg border border-slate-700">
                        {clause.number}
                      </span>

                      <h4 className="font-bold text-white text-sm sm:text-base">{clause.title}</h4>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Risk Level Badge */}
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-0.5 rounded-full ${
                          clause.riskLevel === 'critical'
                            ? 'bg-rose-950/70 text-rose-300 border border-rose-700/50'
                            : clause.riskLevel === 'medium'
                            ? 'bg-amber-950/70 text-amber-300 border border-amber-700/50'
                            : 'bg-purple-950/70 text-purple-300 border border-purple-700/50'
                        }`}
                      >
                        
                        {language === 'ar' ? 'المخالفة: ' : 'Severity: '}
                        {clause.riskLevel === 'critical'
                          ? (language === 'ar' ? 'حرج' : 'Critical')
                          : clause.riskLevel === 'medium'
                          ? (language === 'ar' ? 'متوسط' : 'Medium')
                          : (language === 'ar' ? 'بسيط' : 'Minor')}
                      </span>

                      {/* Copy Clause Button */}
                      <button
                        type="button"
                        onClick={() => handleCopyClause(clause.number, clause.title, clause.requirement)}
                        className={`p-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                          isCopied
                            ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500'
                            : 'bg-slate-900 text-slate-400 hover:text-white border-slate-800'
                        }`}
                        title={language === 'ar' ? 'نسخ مرجع البند' : 'Copy clause reference'}
                      >
                        <span className="text-[10px] inline">
                          {isCopied ? (language === 'ar' ? 'تم النسخ' : 'Copied') : (language === 'ar' ? 'نسخ' : 'Copy')}
                        </span>
                      </button>

                      {/* Link Clause to Observation / NCR */}
                      {onCreateNcrFromClause && (
                        <button
                          type="button"
                          onClick={() =>
                            onCreateNcrFromClause({
                              code: clause.chapterCode,
                              clauseNumber: clause.number,
                              title: clause.title,
                              requirement: clause.requirement,
                              riskLevel: clause.riskLevel,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[10px] font-black transition-all cursor-pointer whitespace-nowrap"
                          title={t('linkToNcr')}
                        >
                          {t('linkToNcr')}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Requirement text */}
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed bg-[#0d1424] p-3.5 rounded-xl border border-slate-800">
                    <strong className="text-amber-300 font-bold block mb-1">
                      {t('requirementLabel')}
                    </strong>
                    {clause.requirement}
                  </p>

                  {/* Tolerance */}
                  <div className="text-xs text-slate-200 bg-amber-950/30 p-3 rounded-xl border border-amber-500/30 flex items-start gap-2">
                    
                    <div>
                      <strong className="text-amber-300 font-bold">{t('toleranceLabel')} </strong>
                      <span>{clause.tolerance}</span>
                    </div>
                  </div>

                  {/* Common Defects Chips */}
                  {clause.commonDefects && clause.commonDefects.length > 0 && (
                    <div>
                      <span className="text-[11px] font-bold text-slate-400 block mb-1.5">
                        {t('commonDefectsLabel')}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {clause.commonDefects.map((defect, dIdx) => (
                          <span
                            key={dIdx}
                            className="bg-[#121a2c] text-rose-300 border border-rose-500/30 px-2.5 py-1 rounded-lg text-xs font-semibold"
                          >
                            • {defect}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* AI SBC Consultant Bar */}
      <div className="bg-[#0d1424] rounded-3xl p-5 border border-slate-800 shadow-xl">
        <div className="flex items-center gap-2 text-amber-400 font-bold text-sm mb-3">
          
          <span>{t('aiAssistantConsultantTitle')}</span>
        </div>

        <form onSubmit={handleAskSBC} className="flex gap-2">
          <input
            type="text"
            value={aiQuery}
            onChange={(e) => setAiQuery(e.target.value)}
            placeholder={t('aiAssistantExamplePlaceholder')}
            className="flex-1 bg-[#080d19] border border-slate-700 text-white text-xs sm:text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-amber-400 placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={isAiSearching || !aiQuery.trim()}
            className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl transition-all shadow-lg shadow-orange-500/20 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            
            <span>{isAiSearching ? t('consultingProgress') : t('consultBtn')}</span>
          </button>
        </form>

        {aiError && (
          <div className="mt-4 p-4 rounded-2xl bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs sm:text-sm leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              
              <div>{aiError}</div>
            </div>
            <button
              type="button"
              onClick={() => handleAskSBC()}
              disabled={isAiSearching || !aiQuery.trim()}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-600/80 hover:bg-rose-500 text-white border border-rose-400/40 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer self-start sm:self-center transition-all duration-150 active:scale-[0.97] disabled:opacity-50"
            >
              
              <span>{language === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
            </button>
          </div>
        )}

        {aiAnswer && (
          <div className="mt-4 p-4 rounded-2xl bg-[#080d19] border border-purple-500/40 text-slate-200 text-xs sm:text-sm leading-relaxed space-y-2 animate-fadeIn shadow-inner">
            <div className="flex items-center justify-between gap-2 text-amber-300 font-bold text-xs border-b border-slate-800 pb-2">
              <span>{t('referenceLegalFatwaTitle')}</span>
              {isDemoAnswer && (
                <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/35 text-[10px] font-black">
                  {t('demoFallbackBadge')}
                </span>
              )}
            </div>
            <div className="whitespace-pre-line text-slate-200">{aiAnswer}</div>
          </div>
        )}
      </div>
    </div>
  );
};
