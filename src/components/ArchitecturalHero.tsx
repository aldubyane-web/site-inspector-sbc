import React from 'react';

import { useI18n } from '../i18n';
import heroBgImage from '../assets/images/architectural_hero_bg_1788419004438.jpg';

interface ArchitecturalHeroProps {
  onStartInspection: () => void;
  onExploreFeatures: () => void;
}

export const ArchitecturalHero: React.FC<ArchitecturalHeroProps> = ({
  onStartInspection,
  onExploreFeatures,
}) => {
  const { language, dir } = useI18n();

  return (
    <section
      id="hero-section"
      dir={dir}
      className="relative w-full rounded-3xl overflow-hidden border border-slate-800/90 shadow-2xl bg-[#070b14] mb-8"
      style={{ minHeight: '640px' }}
    >
      {/* Background Architectural Visual with Vignettes */}
      <div className="absolute inset-0 z-0 select-none pointer-events-none">
        <img
          src={heroBgImage}
          alt="Modern Architectural Engineering Structure"
          className="w-full h-full object-cover object-center scale-[1.03] transition-transform duration-1000"
          referrerPolicy="no-referrer"
        />

        {/* Sophisticated Dark Steel & Obsidian Gradients for Text Contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#070b14] via-[#070b14]/70 to-transparent" />
        <div className="absolute inset-0 rtl:bg-gradient-to-l ltr:bg-gradient-to-r from-[#070b14] via-[#070b14]/90 to-transparent/40" />

        {/* Architectural drafting vertical grid lines matching blueprint/CAD aesthetics */}
        <div className="absolute inset-0 opacity-15 pointer-events-none">
          <div className="w-full h-full max-w-7xl mx-auto grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 h-full">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="border-r border-amber-400/30 h-full" />
            ))}
          </div>
        </div>

        {/* Subtle Warm Amber / Gold Architectural Ambient Light Reflection */}
        <div className="absolute top-1/4 rtl:right-1/4 ltr:left-1/4 w-[500px] h-[350px] bg-amber-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-10 rtl:right-10 ltr:left-10 w-[400px] h-[250px] bg-amber-600/10 rounded-full blur-2xl" />
      </div>

      {/* Hero Content Container */}
      <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 py-16 sm:py-20 lg:py-24 flex flex-col justify-center min-h-[640px]">
        <div className="max-w-3xl rtl:mr-0 ltr:ml-0 space-y-6">
          
          {/* Eyebrow / Tagline Line with Gold Accent (Matching Reference Image Style) */}
          <div className="inline-flex items-center gap-3">
            <div className="h-[2px] w-8 bg-[#e5b842]" />
            <span className="text-[#e5b842] font-black text-xs sm:text-sm tracking-wider uppercase drop-shadow-sm font-mono">
              {language === 'ar'
                ? 'تسليم الدقة · ترخيص معتمد · إنجاز مثالي'
                : 'ENGINEERING ACCURACY · CERTIFIED AUDIT · PERFECT EXECUTION'}
            </span>
          </div>

          {/* Grand Architectural Display Headline */}
          <div className="space-y-1">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-black tracking-tight leading-[1.15] font-serif">
              {/* Line 1: Crisp White */}
              <span className="text-white block drop-shadow-md">
                {language === 'ar' ? 'نُفحِص اليوم..' : 'We Inspect Today..'}
              </span>
              {/* Line 2: Radiant Architectural Gold */}
              <span className="bg-gradient-to-r from-[#ffd978] via-[#e5b842] to-[#dfa938] bg-clip-text text-transparent block drop-shadow-lg font-serif">
                {language === 'ar' ? 'لِنبني بثقة غداً' : 'To Build With Confidence Tomorrow'}
              </span>
            </h1>
          </div>

          {/* Subtitle & Concise Engineering Description */}
          <div className="space-y-3 pt-2">
            <p className="text-lg sm:text-xl font-bold text-slate-100 leading-snug drop-shadow">
              {language === 'ar'
                ? 'فحص هندسي دقيق — مطابقة للمخططات والكود السعودي — تقارير فنية موثوقة'
                : 'Precise Engineering Inspection — Blueprint & SBC Compliance — Authoritative Reports'}
            </p>
            <p className="text-xs sm:text-sm text-slate-300 font-sans max-w-2xl leading-relaxed text-opacity-90">
              {language === 'ar'
                ? 'حلول إنشائية متكاملة بمعايير كود البناء السعودي وجودة تصنع الفارق للمشاريع والمنشآت. تدقيق بالذكاء الاصطناعي، مطابقة المخططات التنفيذية، وإصدار وثائق الاعتماد الميداني في كافة أنحاء المملكة.'
                : 'Comprehensive structural inspection solutions compliant with the Saudi Building Code. Real-time vision intelligence, shop drawing cross-checks, and certified field reports across the Kingdom.'}
            </p>
          </div>

          {/* Action Buttons: 1 Solid Gold + 1 Dark Outline (Matching Reference Image) */}
          <div className="pt-4 flex flex-wrap items-center gap-4">
            {/* Primary Button: Solid Gold with Dark Navy Text & Arrow */}
            <button
              id="btn-hero-start-inspection"
              type="button"
              onClick={onStartInspection}
              className="px-7 py-4 rounded-xl bg-gradient-to-r from-[#f0c554] via-[#e5b842] to-[#cfa030] hover:from-[#fbd872] hover:to-[#dfa938] text-slate-950 font-black text-sm sm:text-base flex items-center gap-3 shadow-xl shadow-amber-500/25 transition-all duration-200 cursor-pointer hover:scale-[1.02] active:scale-95 group"
            >
              <span>{language === 'ar' ? 'ابدأ الفحص الهندسي' : 'Start Site Inspection'}</span>
              
            </button>

            {/* Secondary Button: Dark Steel/Translucent with Gold Hover */}
            <button
              id="btn-hero-explore-features"
              type="button"
              onClick={onExploreFeatures}
              className="px-7 py-4 rounded-xl bg-[#091122]/85 hover:bg-[#111e3b] text-slate-100 hover:text-[#e5b842] border border-slate-700/80 hover:border-[#e5b842]/60 font-bold text-sm sm:text-base flex items-center gap-2.5 shadow-lg backdrop-blur-md transition-all duration-200 cursor-pointer group"
            >
              <span>{language === 'ar' ? 'تعرف على الميزات' : 'Explore System Features'}</span>
              
            </button>
          </div>

          {/* Quick Engineering Specifications Badges Ribbon */}
          <div className="pt-8 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#080e1b]/70 border border-slate-800 backdrop-blur-sm">
              <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center font-black text-xs shrink-0">
                SBC
              </div>
              <div className="overflow-hidden">
                <span className="font-bold text-slate-200 block truncate text-[11px]">
                  {language === 'ar' ? 'كود البناء السعودي' : 'Saudi Building Code'}
                </span>
                <span className="text-amber-400/90 text-[10px] block font-mono">SBC 304 / 302</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#080e1b]/70 border border-slate-800 backdrop-blur-sm">
              <div className="w-7 h-7 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center font-black text-[10px] shrink-0 font-mono">
                CAD
              </div>
              <div className="overflow-hidden">
                <span className="font-bold text-slate-200 block truncate text-[11px]">
                  {language === 'ar' ? 'مطابقة المخططات' : 'Blueprint Match'}
                </span>
                <span className="text-sky-400/90 text-[10px] block">Shop Drawings</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#080e1b]/70 border border-slate-800 backdrop-blur-sm">
              <div className="w-7 h-7 rounded-lg bg-purple-500/15 text-purple-400 flex items-center justify-center font-black text-[10px] shrink-0 font-mono">
                AI
              </div>
              <div className="overflow-hidden">
                <span className="font-bold text-slate-200 block truncate text-[11px]">
                  {language === 'ar' ? 'ذكاء اصطناعي إنشائي' : 'Structural AI'}
                </span>
                <span className="text-purple-400/90 text-[10px] block">Sub-mm Vision</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#080e1b]/70 border border-slate-800 backdrop-blur-sm">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center font-black text-[10px] shrink-0 font-mono">
                PDF
              </div>
              <div className="overflow-hidden">
                <span className="font-bold text-slate-200 block truncate text-[11px]">
                  {language === 'ar' ? 'تقارير فنية رسمية' : 'Official Reports'}
                </span>
                <span className="text-emerald-400/90 text-[10px] block">PDF + Signatures</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};
