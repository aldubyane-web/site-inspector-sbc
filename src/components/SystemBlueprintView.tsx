import React, { useState } from 'react';

import { getConceptualBlueprint, ConceptSection } from '../data/conceptualDesign';
import { useI18n } from '../i18n';

export const SystemBlueprintView: React.FC = () => {
  const { language, dir, t } = useI18n();
  const sections = getConceptualBlueprint(language);
  const [selectedSectionId, setSelectedSectionId] = useState<string>(sections[0].id);

  const activeSection =
    sections.find((s) => s.id === selectedSectionId) || sections[0];

  const getSectionIcon = (iconName: string) => {
    switch (iconName) {
      case 'Target':
        return ;
      case 'Eye':
        return ;
      case 'BookOpen':
        return ;
      case 'Cpu':
        return ;
      case 'ShieldCheck':
        return ;
      case 'FileText':
        return ;
      case 'AlertTriangle':
        return ;
      default:
        return ;
    }
  };

  const handlePrintBlueprint = () => {
    try {
      window.print();
    } catch (e) {
      console.warn('Print not supported in frame:', e);
    }
  };

  return (
    <div className="space-y-6 pb-16" dir={dir}>
      {/* Top Hero Banner */}
      <div className="bg-[#0d1424]/95 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-800 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-4xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold mb-3">
            
            <span>{t('blueprintSpecsDocument')}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white font-serif tracking-tight leading-tight">
            {t('blueprintMainTitle')}
          </h1>

          <p className="text-sm sm:text-base text-slate-300 mt-3 leading-relaxed">
            {t('blueprintMainDesc')}
          </p>

          <div className="flex flex-wrap items-center gap-3 mt-6 pt-4 border-t border-slate-800 text-xs">
            <span className="bg-[#111a2e] px-3 py-1.5 rounded-xl border border-slate-700 text-amber-300 font-mono font-bold">
              {t('blueprintVersionLabel')}
            </span>
            <span className="bg-[#111a2e] px-3 py-1.5 rounded-xl border border-slate-700 text-purple-300 font-semibold">
              {t('blueprintComplianceLabel')}
            </span>
            <button
              onClick={handlePrintBlueprint}
              className={`${language === 'ar' ? 'mr-auto' : 'ml-auto'} px-4 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black rounded-xl transition-all flex items-center gap-1.5 shadow-lg shadow-orange-500/20`}
            >
              
              <span>{t('printExportDocBtn')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Sidebar Navigator + Detail Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Sections Navigator */}
        <div className="lg:col-span-4 space-y-3 sticky top-24">
          <div className="bg-[#0d1424] rounded-3xl p-4 border border-slate-800 shadow-xl">
            <h3 className="font-black text-white text-sm mb-3 flex items-center gap-2">
              
              <span>{t('sevenPillarsTitle')}</span>
            </h3>

            <div className="space-y-1.5">
              {sections.map((section) => {
                const isActive = selectedSectionId === section.id;
                return (
                  <button
                    key={section.id}
                    onClick={() => setSelectedSectionId(section.id)}
                    className={`w-full ${language === 'ar' ? 'text-right' : 'text-left'} p-3 rounded-2xl border transition-all text-xs flex items-center gap-3 ${
                      isActive
                        ? 'bg-gradient-to-r from-purple-950 via-[#1a1c38] to-[#1e1730] text-white border-purple-500/80 shadow-lg shadow-purple-950/40 font-bold ring-1 ring-purple-400'
                        : 'bg-[#0f172a]/60 text-slate-300 border-slate-800 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-xl flex items-center justify-center font-mono font-black shrink-0 ${
                        isActive
                          ? 'bg-gradient-to-br from-amber-500 to-orange-500 text-slate-950'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {section.number}
                    </span>

                    <div className="flex-1 min-w-0">
                      <div className="truncate font-bold text-white">{section.title}</div>
                      <div
                        className={`text-[11px] truncate ${
                          isActive ? 'text-amber-300' : 'text-slate-400'
                        }`}
                      >
                        {section.subtitle}
                      </div>
                    </div>

                    
                  </button>
                );
              })}
            </div>
          </div>

          {/* Integration readiness card */}
          <div className="bg-[#0d1424] rounded-3xl p-5 border border-slate-800 text-slate-300 text-xs space-y-2 shadow-xl">
            <span className="font-black text-amber-400 flex items-center gap-1.5 text-xs">
              
              {t('integrationReadinessTitle')}
            </span>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              {t('integrationReadinessDesc')}
            </p>
          </div>
        </div>

        {/* Content Area: Selected Section Details */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-[#0d1424] rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl space-y-6">
            {/* Section Header */}
            <div className="border-b border-slate-800 pb-5">
              <div className="flex items-center gap-2 text-amber-400 text-xs font-black font-mono uppercase mb-2">
                <span>{t('pillarNumberLabel')} {activeSection.number}</span>
                <span className="text-slate-600">•</span>
                <span className="text-purple-400">SYSTEM BLUEPRINT SPECIFICATION</span>
              </div>
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-purple-500/40 text-amber-400 flex items-center justify-center shrink-0 shadow-md font-mono font-black text-base">
                  {activeSection.number}
                </div>
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-white font-serif">
                    {activeSection.title}
                  </h2>
                  <p className="text-xs sm:text-sm font-bold text-slate-400 mt-1">
                    {activeSection.subtitle}
                  </p>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 bg-[#080d19] p-4 rounded-2xl border border-slate-800 mt-4 leading-relaxed font-sans">
                {activeSection.summary}
              </p>
            </div>

            {/* Visual Architectural Diagram */}
            {activeSection.architecturalDiagram && (
              <div className="bg-[#080d19] rounded-2xl p-5 border border-slate-800 text-white space-y-4 shadow-inner">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-black text-amber-400 flex items-center gap-1.5">
                    
                    {t('dataflowPipelineTitle')}
                  </span>
                  <span className="font-mono text-[10px] text-purple-400 font-bold">DATAFLOW PIPELINE</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
                  {activeSection.architecturalDiagram.nodes.map((node, idx) => (
                    <div
                      key={node.id}
                      className={`p-3 rounded-2xl border flex flex-col justify-between text-center relative ${
                        node.type === 'ai'
                          ? 'bg-purple-950/70 border-purple-500 shadow-md ring-1 ring-purple-400'
                          : node.type === 'database'
                          ? 'bg-indigo-950/70 border-indigo-600'
                          : node.type === 'output'
                          ? 'bg-amber-950/70 border-amber-500'
                          : 'bg-slate-900/90 border-slate-700'
                      }`}
                    >
                      <div className="text-[10px] font-mono text-amber-300 uppercase tracking-wider mb-1 font-bold">
                        {language === 'ar' ? `خطوة 0${idx + 1}` : `Step 0${idx + 1}`}
                      </div>
                      <div className="text-xs font-black text-white mb-2 leading-snug">
                        {node.label}
                      </div>
                      <div className="text-[11px] text-slate-300 bg-black/60 py-1 px-2 rounded-lg font-sans border border-slate-800">
                        {node.role}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Subsections Detailed Breakdown */}
            <div className="space-y-5">
              {activeSection.subsections.map((sub, idx) => (
                <div
                  key={idx}
                  className="bg-[#090f1d] rounded-2xl p-5 border border-slate-800/90 space-y-3 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-black text-white text-sm sm:text-base flex items-center gap-2">
                      <span className="w-6 h-6 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-slate-950 text-xs flex items-center justify-center font-black font-mono shrink-0">
                        {idx + 1}
                      </span>
                      <span>{sub.title}</span>
                    </h3>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-sans">
                    {sub.description}
                  </p>

                  <div className="space-y-2 pt-2">
                    <span className="text-xs font-bold text-amber-300 block">
                      {language === 'ar' ? 'التفاصيل الفنية والاشتراطات الهندسية:' : 'Technical Specifications & Engineering Criteria:'}
                    </span>
                    <ul className="space-y-2 text-xs text-slate-300">
                      {sub.details.map((detail, dIdx) => (
                        <li key={dIdx} className="flex items-start gap-2 leading-relaxed">
                          
                          <span>{detail}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {sub.technicalBadges && sub.technicalBadges.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-800">
                      <span className="text-[10px] text-slate-400 font-bold ml-1">
                        {language === 'ar' ? 'التقنيات والمرجعيات:' : 'Technologies & Standards:'}
                      </span>
                      {sub.technicalBadges.map((badge, bIdx) => (
                        <span
                          key={bIdx}
                          className="bg-[#131c30] text-purple-200 border border-purple-500/30 px-2 py-0.5 rounded-lg text-[11px] font-semibold"
                        >
                          {badge}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Bottom Next/Prev Navigation */}
            <div className="flex items-center justify-between pt-6 border-t border-slate-800">
              {(() => {
                const currentIndex = sections.findIndex((s) => s.id === selectedSectionId);
                const prevSection = sections[currentIndex - 1];
                const nextSection = sections[currentIndex + 1];

                return (
                  <>
                    {prevSection ? (
                      <button
                        onClick={() => setSelectedSectionId(prevSection.id)}
                        className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-amber-400 transition-colors"
                      >
                        
                        <span>{language === 'ar' ? `السابق: ${prevSection.title}` : `Previous: ${prevSection.title}`}</span>
                      </button>
                    ) : (
                      <div />
                    )}

                    {nextSection ? (
                      <button
                        onClick={() => setSelectedSectionId(nextSection.id)}
                        className="flex items-center gap-2 text-xs font-black text-amber-400 hover:text-amber-300 transition-colors"
                      >
                        <span>{language === 'ar' ? `التالي: ${nextSection.title}` : `Next: ${nextSection.title}`}</span>
                        
                      </button>
                    ) : (
                      <div />
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

