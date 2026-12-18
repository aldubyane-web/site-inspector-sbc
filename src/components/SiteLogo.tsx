import React from 'react';

export interface SiteLogoProps {
  variant?: 'full' | 'badge' | 'horizontal' | 'icon';
  theme?: 'dark' | 'light' | 'gold' | 'auto';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
  showSubtitle?: boolean;
  showEngineerName?: boolean;
  interactive?: boolean;
  language?: 'ar' | 'en';
}

/**
 * Official Approved Engineering Site Monitor Logo Component
 * الشعار النهائي والمعتمد:
 * - الشعار الرمزي في الأعلى (ES + Pin + Measuring Tape with 1-9 ruler marks)
 * - النص العربي: «مراقب الموقع الهندسي»
 * - النص الإنجليزي: «ENGINEERING SITE MONITOR»
 * - الاعتماد: «مهندس مدني / أحمد هليل الذبياني»
 */
export const SiteLogo: React.FC<SiteLogoProps> = ({
  variant = 'full',
  theme = 'dark',
  size = 'md',
  className = '',
  showSubtitle = true,
  showEngineerName = true,
  interactive = false,
  language,
}) => {
  const activeLang: 'ar' | 'en' =
    language ||
    (typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'ar');
  const isEn = activeLang === 'en';
  const primaryTitle = isEn ? 'ENGINEERING SITE MONITOR' : 'مراقب الموقع الهندسي';
  const secondarySubtitle = isEn ? 'SBC Field Quality & Compliance' : 'ENGINEERING SITE MONITOR';
  const engineerLabel = isEn
    ? 'Civil Eng. Ahmed Hulaiel Al-Dubyane'
    : 'مهندس مدني / أحمد هليل الذبياني';
  const isLight = theme === 'light';

  // Size configurations for emblem and typography
  const sizeConfig = {
    xs: {
      iconSize: 28,
      arabicText: 'text-[11px]',
      englishText: 'text-[7px]',
      engineerText: 'text-[8.5px]',
      spacing: 'space-y-0.5',
      gap: 'gap-1.5',
    },
    sm: {
      iconSize: 38,
      arabicText: 'text-xs sm:text-sm font-black',
      englishText: 'text-[8px] sm:text-[9px] tracking-wider',
      engineerText: 'text-[10px] sm:text-xs font-bold',
      spacing: 'space-y-1',
      gap: 'gap-2.5',
    },
    md: {
      iconSize: 56,
      arabicText: 'text-base sm:text-lg font-black',
      englishText: 'text-[9.5px] sm:text-[11px] tracking-wider',
      engineerText: 'text-xs sm:text-sm font-bold',
      spacing: 'space-y-1.5',
      gap: 'gap-3',
    },
    lg: {
      iconSize: 76,
      arabicText: 'text-xl sm:text-2xl font-black',
      englishText: 'text-xs sm:text-sm tracking-widest',
      engineerText: 'text-sm sm:text-base font-bold',
      spacing: 'space-y-2',
      gap: 'gap-3.5',
    },
    xl: {
      iconSize: 104,
      arabicText: 'text-2xl sm:text-3xl font-black',
      englishText: 'text-sm sm:text-base tracking-widest',
      engineerText: 'text-base sm:text-lg font-bold',
      spacing: 'space-y-2.5',
      gap: 'gap-4',
    },
    '2xl': {
      iconSize: 140,
      arabicText: 'text-3xl sm:text-4xl font-black',
      englishText: 'text-base sm:text-lg tracking-widest',
      engineerText: 'text-lg sm:text-xl font-bold',
      spacing: 'space-y-3',
      gap: 'gap-5',
    },
  }[size];

  // Color schemes
  const colors = isLight
    ? {
        arabic: 'text-[#b45309]', // Rich deep amber/gold for high contrast on light paper
        english: 'text-[#b45309]',
        engineer: 'text-[#92400e]',
        bgFilter: '',
      }
    : {
        arabic: 'text-[#fbbf24]', // Luminous gold neon
        english: 'text-[#fbbf24]',
        engineer: 'text-[#f59e0b]',
        bgFilter: 'drop-shadow(0 0 12px rgba(245, 158, 11, 0.25))',
      };

  // High-Precision SVG Emblem Component
  const Emblem = ({ sizePx }: { sizePx: number }) => (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none transition-transform duration-300 ${
        interactive ? 'hover:scale-105' : ''
      }`}
      style={{ filter: colors.bgFilter }}
    >
      <defs>
        {/* Outer Ring Gold-to-Cyan Neon Gradient */}
        <linearGradient id="ringGrad" x1="20" y1="20" x2="180" y2="180" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="65%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>

        {/* Secondary Inner Ring Gradient */}
        <linearGradient id="innerRingGrad" x1="30" y1="30" x2="170" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.8" />
          <stop offset="50%" stopColor="#0284C7" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.8" />
        </linearGradient>

        {/* Map Pin Azure Gradient Fill */}
        <linearGradient id="pinFillGrad" x1="80" y1="40" x2="125" y2="105" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="35%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>

        {/* Measuring Tape Blue Body Gradient */}
        <linearGradient id="tapeBodyGrad" x1="60" y1="60" x2="150" y2="150" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284C7" />
          <stop offset="50%" stopColor="#0369A1" />
          <stop offset="100%" stopColor="#075985" />
        </linearGradient>

        {/* Golden Metallic Stroke Gradient */}
        <linearGradient id="goldStrokeGrad" x1="40" y1="40" x2="160" y2="160" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>

        {/* Subtle Radial Glow for dark mode */}
        <radialGradient id="ambientEmblemGlow" cx="100" cy="100" r="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.18" />
          <stop offset="60%" stopColor="#0284C7" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#060b13" stopOpacity="0" />
        </radialGradient>

        {/* Shadow Filter */}
        <filter id="neonGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Ambient background glow disk */}
      {!isLight && (
        <circle cx="100" cy="100" r="92" fill="url(#ambientEmblemGlow)" />
      )}

      {/* Outer Glow Ring */}
      <circle
        cx="100"
        cy="100"
        r="91"
        stroke="url(#ringGrad)"
        strokeWidth="4.5"
        strokeLinecap="round"
      />

      {/* Inner Concentric Bevel Ring */}
      <circle
        cx="100"
        cy="100"
        r="83"
        stroke="url(#innerRingGrad)"
        strokeWidth="1.8"
        strokeOpacity={isLight ? '0.4' : '0.6'}
      />

      {/* ========================================================
          LETTER "E" (Left Monogram in Gold Outline)
          ======================================================== */}
      <g id="letter-E" stroke="url(#goldStrokeGrad)" strokeWidth="4.5" strokeLinecap="square" strokeLinejoin="miter">
        {/* Back vertical spine */}
        <line x1="52" y1="52" x2="52" y2="108" />
        {/* Top bar */}
        <line x1="52" y1="52" x2="88" y2="52" />
        {/* Middle bar */}
        <line x1="52" y1="80" x2="82" y2="80" />
        {/* Bottom bar */}
        <line x1="52" y1="108" x2="88" y2="108" />
      </g>

      {/* ========================================================
          CURVED MEASURING TAPE FORMING "S" WITH RULER GRADUATIONS
          ======================================================== */}
      <g id="measuring-tape-S">
        {/* Filled blue ribbon path of the measuring tape */}
        <path
          d="M 124 53
             C 142 53, 156 68, 156 86
             C 156 104, 134 116, 114 124
             C 94 132, 78 138, 78 152
             C 78 162, 88 170, 102 170
             C 114 170, 126 164, 134 154
             L 142 162
             C 130 176, 114 182, 98 182
             C 74 182, 64 168, 64 150
             C 64 128, 86 116, 106 108
             C 126 100, 142 92, 142 82
             C 142 72, 132 64, 120 64
             C 106 64, 96 72, 92 80
             Z"
          fill="url(#tapeBodyGrad)"
          stroke="url(#goldStrokeGrad)"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />

        {/* Measuring Tape Hook / Tab at bottom-left */}
        <rect
          x="62"
          y="144"
          width="7"
          height="14"
          rx="2"
          fill="#F59E0B"
          stroke="#D97706"
          strokeWidth="1.5"
        />
        <circle cx="65.5" cy="151" r="1.5" fill="#1E293B" />

        {/* Yellow Ruler Graduations (Tick Marks & Numbers: 1, 2, 3, 4, 5, 6, 7, 8, 9) */}
        <g id="ruler-graduations" stroke="#FDE047" strokeWidth="1.5" strokeLinecap="round">
          {/* Ticks along upper curve */}
          <line x1="126" y1="55" x2="124" y2="62" />
          <line x1="134" y1="59" x2="131" y2="66" />
          <line x1="142" y1="66" x2="137" y2="72" />
          <line x1="148" y1="75" x2="142" y2="79" />
          <line x1="151" y1="86" x2="144" y2="87" />
          <line x1="148" y1="97" x2="141" y2="95" />
          
          {/* Ticks along diagonal middle */}
          <line x1="136" y1="107" x2="130" y2="103" />
          <line x1="124" y1="116" x2="119" y2="110" />
          <line x1="112" y1="123" x2="107" y2="116" />
          <line x1="100" y1="131" x2="96" y2="123" />
          
          {/* Ticks along lower loop */}
          <line x1="88" y1="140" x2="85" y2="132" />
          <line x1="77" y1="150" x2="73" y2="142" />
          <line x1="78" y1="162" x2="84" y2="159" />
          <line x1="88" y1="172" x2="92" y2="165" />
          <line x1="102" y1="175" x2="103" y2="167" />
          <line x1="116" y1="171" x2="114" y2="164" />
          <line x1="128" y1="163" x2="124" y2="157" />
        </g>

        {/* Small Yellow Measurement Numbers printed along the curve */}
        <g id="ruler-numbers" fill="#FDE047" fontSize="6.5" fontWeight="900" fontFamily="sans-serif" textAnchor="middle">
          <text x="136" y="69">1</text>
          <text x="144" y="80">2</text>
          <text x="143" y="93">3</text>
          <text x="132" y="104">4</text>
          <text x="120" y="113">5</text>
          <text x="108" y="122">6</text>
          <text x="96" y="131">7</text>
          <text x="83" y="145">8</text>
          <text x="76" y="158">9</text>
        </g>
      </g>

      {/* ========================================================
          CENTRAL MAP PIN (Location Marker with Blue Fill & Gold Rim)
          ======================================================== */}
      <g id="central-map-pin">
        {/* Pin body and head shape */}
        <path
          d="M 104 38
             C 86 38, 74 52, 74 70
             C 74 86, 92 108, 104 122
             C 116 108, 134 86, 134 70
             C 134 52, 122 38, 104 38
             Z"
          fill="url(#pinFillGrad)"
          stroke="url(#goldStrokeGrad)"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />

        {/* Pin Central Circular Hole */}
        <circle
          cx="104"
          cy="66"
          r="10.5"
          fill={isLight ? '#FFFFFF' : '#070B14'}
          stroke="url(#goldStrokeGrad)"
          strokeWidth="3.8"
        />
      </g>
    </svg>
  );

  // Variant: Icon only
  if (variant === 'icon') {
    return (
      <div className={`inline-flex items-center justify-center ${className}`}>
        <Emblem sizePx={sizeConfig.iconSize} />
      </div>
    );
  }

  // Variant: Badge (Emblem + Side-by-Side titles for compact navbar)
  if (variant === 'badge') {
    return (
      <div className={`inline-flex items-center ${sizeConfig.gap} select-none ${className}`}>
        <Emblem sizePx={sizeConfig.iconSize} />
        <div className="flex flex-col justify-center text-start">
          <span className={`font-black font-serif leading-tight ${colors.arabic} ${sizeConfig.arabicText}`}>
            {primaryTitle}
          </span>
          {showSubtitle && (
            <span className={`font-black font-sans uppercase leading-none text-[8px] sm:text-[9.5px] tracking-wider opacity-90 ${colors.english}`}>
              {secondarySubtitle}
            </span>
          )}
          {showEngineerName && (
            <span className={`font-bold font-sans text-[8.5px] sm:text-[10.5px] leading-tight text-amber-500/90 ${colors.engineer}`}>
              {engineerLabel}
            </span>
          )}
        </div>
      </div>
    );
  }

  // Variant: Horizontal (Emblem on side + cleanly formatted stack)
  if (variant === 'horizontal') {
    return (
      <div className={`inline-flex items-center ${sizeConfig.gap} select-none ${className}`}>
        <Emblem sizePx={sizeConfig.iconSize} />
        <div className={`flex flex-col ${sizeConfig.spacing}`}>
          <h1 className={`font-black font-serif leading-tight ${colors.arabic} ${sizeConfig.arabicText}`}>
            {primaryTitle}
          </h1>
          {showSubtitle && (
            <p className={`font-black font-sans uppercase leading-none tracking-widest ${colors.english} ${sizeConfig.englishText}`}>
              {secondarySubtitle}
            </p>
          )}
          {showEngineerName && (
            <p className={`font-bold font-sans leading-tight ${colors.engineer} ${sizeConfig.engineerText}`}>
              {engineerLabel}
            </p>
          )}
        </div>
      </div>
    );
  }

  // Default: Full Stacked Vertical Lockup (Emblem Top -> Title -> Subtitle -> Engineer Name)
  return (
    <div
      className={`inline-flex flex-col items-center text-center select-none ${className}`}
      dir={isEn ? 'ltr' : 'rtl'}
    >
      {/* Top Symbolic Emblem */}
      <div className="mb-2 flex items-center justify-center">
        <Emblem sizePx={sizeConfig.iconSize} />
      </div>

      {/* Main Title */}
      <div className={`font-black font-serif leading-snug tracking-normal ${colors.arabic} ${sizeConfig.arabicText}`}>
        {primaryTitle}
      </div>

      {/* Subtitle Directly Below */}
      {showSubtitle && (
        <div
          className={`font-black font-sans uppercase leading-tight tracking-wider ${colors.english} ${sizeConfig.englishText} mt-0.5`}
          dir="ltr"
        >
          {secondarySubtitle}
        </div>
      )}

      {/* Civil Engineer Accreditation Subtitle */}
      {showEngineerName && (
        <div className={`font-bold font-sans leading-tight ${colors.engineer} ${sizeConfig.engineerText} mt-1`}>
          {engineerLabel}
        </div>
      )}
    </div>
  );
};
