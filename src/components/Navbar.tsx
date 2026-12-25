import React, { useState, useRef, useEffect } from 'react';
import { useI18n } from '../i18n';
import { useAuth } from '../contexts/AuthContext';
import { SiteLogo } from './SiteLogo';
import { PWAInstallButton } from './PWAInstallButton';

export type AppNavTab =
  | 'inspector'
  | 'blueprint_library'
  | 'blueprint'
  | 'sbc'
  | 'project_board'
  | 'about'
  | 'workflow'
  | 'privacy';

interface NavbarProps {
  activeTab: AppNavTab;
  setActiveTab: (tab: AppNavTab) => void;
  hasActiveResult: boolean;
  onOpenReportModal: () => void;
  onOpenProjectsSidebar?: () => void;
  onOpenFeaturesModal?: () => void;
  onStartInspection?: () => void;
  onOpenSiteMapModal?: () => void;
  onOpenAccountModal?: (tab: 'profile' | 'records') => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  hasActiveResult,
  onOpenReportModal,
  onOpenProjectsSidebar,
  onOpenFeaturesModal,
  onStartInspection,
  onOpenSiteMapModal,
  onOpenAccountModal,
}) => {
  const { language, toggleLanguage, t } = useI18n();
  const { user, signOutUser } = useAuth();
  const isAr = language === 'ar';

  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState<boolean>(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState<boolean>(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setIsAccountMenuOpen(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isMoreActive =
    activeTab === 'workflow' || activeTab === 'about' || activeTab === 'privacy';

  const btnMotion =
    'transition-colors duration-150 ease-out active:scale-[0.98] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70';

  const navTabClass = (isActive: boolean, activeStyle: string, idleStyle: string) =>
    `flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-xl text-xs font-bold ${btnMotion} ${
      isActive ? activeStyle : idleStyle
    }`;

  const userInitial = (user?.fullName || user?.email || 'م').trim().charAt(0).toUpperCase();

  return (
    <header className="bg-[#070b14]/95 border-b border-slate-800/80 sticky top-0 z-40 text-white backdrop-blur-md shadow-xl">
      <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6">
        {/* Top Row: Brand + Desktop Nav + Account Controls */}
        <div className="flex items-center justify-between py-2 sm:py-2.5 min-h-[64px] sm:min-h-[68px] gap-2 lg:gap-3">
          {/* Logo & App Branding */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('inspector');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 sm:gap-3 shrink-0 text-start cursor-pointer group focus-visible:outline-none"
            title={t('appTitle')}
          >
            <div className="p-1 rounded-xl bg-[#090e1a] border border-amber-500/30 shadow-md shadow-amber-500/10 flex items-center justify-center shrink-0 group-hover:border-amber-400/60 transition-colors">
              <SiteLogo variant="icon" theme="dark" size="sm" interactive />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm sm:text-base lg:text-lg font-black tracking-tight text-amber-400 font-serif whitespace-nowrap">
                  {t('appTitle')}
                </span>
                <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/35">
                  SBC
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px]">
                <span className="text-slate-400 font-bold truncate max-w-[190px] sm:max-w-[260px]">
                  {user?.organizationName || (isAr ? 'م. أحمد هليل الذبياني' : 'Eng. Ahmed Al-Zubyani')}
                </span>
              </div>
            </div>
          </button>

          {/* Desktop Navigation Bar — one clean unified bar */}
          <nav
            aria-label={isAr ? 'التنقل الرئيسي' : 'Primary navigation'}
            className="hidden md:flex items-center gap-1 p-1 rounded-2xl bg-slate-900/90 border border-slate-800"
          >
            <button
              id="nav-tab-home"
              type="button"
              onClick={() => {
                setActiveTab('inspector');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={navTabClass(
                activeTab === 'inspector',
                'bg-slate-700/90 text-white font-black shadow-xs ring-1 ring-slate-500/40',
                'text-slate-300 hover:bg-slate-800 hover:text-white'
              )}
            >
              <span>{isAr ? 'الرئيسية' : 'Home'}</span>
            </button>

            <button
              id="nav-tab-inspect"
              type="button"
              onClick={() => {
                setActiveTab('inspector');
                if (onStartInspection) onStartInspection();
              }}
              className={`flex items-center px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-black ${btnMotion} bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-sm shadow-amber-500/20`}
            >
              <span>{isAr ? 'الفحص' : 'Inspect'}</span>
            </button>

            {hasActiveResult && (
              <button
                id="nav-btn-view-report"
                type="button"
                onClick={onOpenReportModal}
                className={`flex items-center px-2.5 py-1.5 min-h-[36px] rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-black shadow-sm ${btnMotion}`}
              >
                <span>{isAr ? 'التقرير' : 'Report'}</span>
              </button>
            )}

            <span className="w-px h-5 bg-slate-700/70 mx-0.5 shrink-0" aria-hidden="true" />

            <button
              id="nav-tab-sbc"
              type="button"
              onClick={() => setActiveTab('sbc')}
              className={navTabClass(
                activeTab === 'sbc',
                'bg-amber-500 text-slate-950 font-black shadow-xs',
                'text-slate-300 hover:bg-slate-800 hover:text-white'
              )}
            >
              <span>{isAr ? 'كود SBC' : 'SBC Code'}</span>
            </button>

            <button
              id="nav-tab-blueprint-library"
              type="button"
              onClick={() => setActiveTab('blueprint_library')}
              className={navTabClass(
                activeTab === 'blueprint_library',
                'bg-amber-500 text-slate-950 font-black shadow-xs',
                'text-slate-300 hover:bg-slate-800 hover:text-white'
              )}
            >
              <span>{isAr ? 'المكتبة' : 'Library'}</span>
            </button>

            {onOpenProjectsSidebar && (
              <button
                id="nav-btn-projects-sidebar"
                type="button"
                onClick={onOpenProjectsSidebar}
                className={navTabClass(
                  false,
                  '',
                  'text-slate-300 hover:bg-slate-800 hover:text-white'
                )}
              >
                <span>{isAr ? 'المشاريع' : 'Projects'}</span>
              </button>
            )}

            {onOpenSiteMapModal && (
              <button
                id="nav-btn-sitemap"
                type="button"
                onClick={onOpenSiteMapModal}
                className={navTabClass(
                  false,
                  '',
                  'text-slate-300 hover:bg-slate-800 hover:text-white'
                )}
              >
                <span>{isAr ? 'الخريطة' : 'Map'}</span>
              </button>
            )}

            <button
              id="nav-tab-blueprint"
              type="button"
              onClick={() => setActiveTab('blueprint')}
              className={navTabClass(
                activeTab === 'blueprint',
                'bg-amber-500 text-slate-950 font-black shadow-xs',
                'text-slate-300 hover:bg-slate-800 hover:text-white'
              )}
            >
              <span>{isAr ? 'المعمارية' : 'Architecture'}</span>
            </button>

            <button
              id="nav-tab-project-board"
              type="button"
              onClick={() => setActiveTab('project_board')}
              className={navTabClass(
                activeTab === 'project_board',
                'bg-amber-500 text-slate-950 font-black shadow-xs',
                'text-slate-300 hover:bg-slate-800 hover:text-white'
              )}
            >
              <span>{isAr ? 'لوحة المشروع' : 'Project Board'}</span>
            </button>

            <span className="w-px h-5 bg-slate-700/70 mx-0.5 shrink-0" aria-hidden="true" />

            {/* More: secondary views grouped in one dropdown */}
            <div className="relative" ref={moreMenuRef}>
              <button
                id="nav-btn-more"
                type="button"
                onClick={() => setIsMoreMenuOpen((prev) => !prev)}
                className={navTabClass(
                  isMoreActive,
                  'bg-amber-500 text-slate-950 font-black shadow-xs',
                  'text-slate-300 hover:bg-slate-800 hover:text-white'
                )}
                aria-haspopup="menu"
                aria-expanded={isMoreMenuOpen}
              >
                <span>{isAr ? 'المزيد' : 'More'}</span>
                <span className="text-[9px] leading-none">▾</span>
              </button>

              {isMoreMenuOpen && (
                <div
                  className={`absolute top-full mt-2 ${
                    isAr ? 'left-0' : 'right-0'
                  } w-52 rounded-2xl bg-[#0b1222] border border-slate-700 shadow-2xl overflow-hidden z-50 p-1.5 space-y-1 text-xs`}
                  role="menu"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      setActiveTab('workflow');
                    }}
                    className="w-full text-start px-3 py-2.5 rounded-xl text-slate-200 hover:bg-slate-800 hover:text-amber-300 font-bold transition-colors cursor-pointer"
                  >
                    {isAr ? 'الآلية' : 'Workflow'}
                  </button>

                  {onOpenFeaturesModal && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        onOpenFeaturesModal();
                      }}
                      className="w-full text-start px-3 py-2.5 rounded-xl text-slate-200 hover:bg-slate-800 hover:text-amber-300 font-bold transition-colors cursor-pointer"
                    >
                      {isAr ? 'المزايا' : 'Features'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      setActiveTab('about');
                    }}
                    className="w-full text-start px-3 py-2.5 rounded-xl text-slate-200 hover:bg-slate-800 hover:text-amber-300 font-bold transition-colors cursor-pointer"
                  >
                    {isAr ? 'من نحن' : 'About Us'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      setActiveTab('privacy');
                    }}
                    className="w-full text-start px-3 py-2.5 rounded-xl text-slate-200 hover:bg-slate-800 hover:text-amber-300 font-bold transition-colors cursor-pointer"
                  >
                    {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
                  </button>
                </div>
              )}
            </div>
          </nav>

          {/* Right Utilities: PWA Install + Language + Account Dropdown */}
          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton />

            <button
              id="global-language-toggle-btn"
              type="button"
              onClick={toggleLanguage}
              className={`flex items-center px-2.5 py-1.5 min-h-[36px] rounded-xl text-xs font-black bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 ${btnMotion}`}
              title={isAr ? 'Switch interface & reports to English (EN)' : 'التبديل إلى اللغة العربية (AR)'}
            >
              <span>{isAr ? 'EN' : 'عربي'}</span>
            </button>

            {/* User Account Dropdown */}
            {user && (
              <div className="relative" ref={accountMenuRef}>
                <button
                  id="nav-account-menu-btn"
                  type="button"
                  onClick={() => setIsAccountMenuOpen((prev) => !prev)}
                  className={`flex items-center gap-2 px-2.5 py-1.5 min-h-[36px] rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-amber-500/50 text-xs ${btnMotion}`}
                >
                  <span className="w-6 h-6 rounded-lg bg-amber-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0">
                    {userInitial}
                  </span>
                  <div className="hidden sm:flex flex-col text-start leading-tight max-w-[130px]">
                    <span className="text-white font-bold truncate">{user.fullName}</span>
                    {user.organizationName && (
                      <span className="text-[10px] text-slate-400 truncate">
                        {user.organizationName}
                      </span>
                    )}
                  </div>
                </button>

                {isAccountMenuOpen && (
                  <div
                    className={`absolute top-full mt-2 ${
                      isAr ? 'left-0' : 'right-0'
                    } w-64 rounded-2xl bg-[#0b1222] border border-slate-700 shadow-2xl overflow-hidden z-50`}
                  >
                    <div className="px-4 py-3 bg-[#070b14] border-b border-slate-800">
                      <div className="text-xs font-black text-white truncate">{user.fullName}</div>
                      {user.organizationName && (
                        <div className="text-[11px] text-amber-300 font-bold truncate mt-0.5">
                          {user.organizationName}
                        </div>
                      )}
                      <div className="text-[11px] text-slate-400 truncate mt-0.5" dir="ltr">
                        {user.email}
                      </div>
                    </div>

                    <div className="p-1.5 space-y-1 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountMenuOpen(false);
                          onOpenAccountModal?.('profile');
                        }}
                        className="w-full text-start px-3 py-2.5 rounded-xl text-slate-200 hover:bg-slate-800 hover:text-amber-300 font-bold transition-colors cursor-pointer"
                      >
                        {isAr ? 'حسابي وبيانات المهندس/الشركة' : 'My Account & Organization'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountMenuOpen(false);
                          onOpenAccountModal?.('records');
                        }}
                        className="w-full text-start px-3 py-2.5 rounded-xl text-slate-200 hover:bg-slate-800 hover:text-emerald-300 font-bold transition-colors cursor-pointer"
                      >
                        {isAr ? 'مشاريعي وفحوصاتي المحفوظة' : 'My Saved Projects & Inspections'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountMenuOpen(false);
                          setActiveTab('about');
                        }}
                        className="w-full text-start px-3 py-2.5 rounded-xl text-slate-200 hover:bg-slate-800 hover:text-white font-bold transition-colors cursor-pointer"
                      >
                        {isAr ? 'من نحن' : 'About Us'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountMenuOpen(false);
                          setActiveTab('privacy');
                        }}
                        className="w-full text-start px-3 py-2.5 rounded-xl text-slate-200 hover:bg-slate-800 hover:text-white font-bold transition-colors cursor-pointer"
                      >
                        {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
                      </button>

                      <div className="my-1 border-t border-slate-800" />

                      <button
                        type="button"
                        onClick={async () => {
                          setIsAccountMenuOpen(false);
                          await signOutUser();
                        }}
                        className="w-full text-start px-3 py-2.5 rounded-xl text-rose-300 hover:bg-rose-950/60 hover:text-rose-200 font-black transition-colors cursor-pointer"
                      >
                        {isAr ? 'تسجيل الخروج' : 'Sign Out'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Mobile Smooth Touch Navigation Strip */}
        <nav
          aria-label={isAr ? 'تنقل الجوال' : 'Mobile navigation'}
          className="md:hidden pb-2 pt-1.5 border-t border-slate-800/80"
        >
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar snap-x snap-mandatory text-xs">
            <button
              type="button"
              onClick={() => {
                setActiveTab('inspector');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`snap-start min-h-[38px] px-3 rounded-xl font-bold flex items-center shrink-0 border ${btnMotion} ${
                activeTab === 'inspector'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 font-black'
                  : 'bg-slate-900/90 text-slate-300 border-slate-800'
              }`}
            >
              <span>{isAr ? 'الرئيسية' : 'Home'}</span>
            </button>

            {hasActiveResult && (
              <button
                type="button"
                onClick={onOpenReportModal}
                className={`snap-start min-h-[38px] px-3 rounded-xl font-black flex items-center shrink-0 bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 ${btnMotion}`}
              >
                <span>{isAr ? 'التقرير' : 'Report'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('sbc')}
              className={`snap-start min-h-[38px] px-3 rounded-xl font-bold flex items-center shrink-0 border ${btnMotion} ${
                activeTab === 'sbc'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 font-black'
                  : 'bg-slate-900/90 text-slate-300 border-slate-800'
              }`}
            >
              <span>{isAr ? 'كود SBC' : 'SBC Code'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('blueprint_library')}
              className={`snap-start min-h-[38px] px-3 rounded-xl font-bold flex items-center shrink-0 border ${btnMotion} ${
                activeTab === 'blueprint_library'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 font-black'
                  : 'bg-slate-900/90 text-slate-300 border-slate-800'
              }`}
            >
              <span>{isAr ? 'المكتبة' : 'Library'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('project_board')}
              className={`snap-start min-h-[38px] px-3 rounded-xl font-bold flex items-center shrink-0 border ${btnMotion} ${
                activeTab === 'project_board'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                  : 'bg-slate-900/90 text-amber-300 border-slate-800'
              }`}
            >
              <span>{isAr ? 'لوحة المشروع' : 'Project Board'}</span>
            </button>

            {onOpenProjectsSidebar && (
              <button
                type="button"
                onClick={onOpenProjectsSidebar}
                className={`snap-start min-h-[38px] px-3 rounded-xl font-bold flex items-center shrink-0 bg-slate-900/90 text-slate-300 border border-slate-800 ${btnMotion}`}
              >
                <span>{isAr ? 'المشاريع' : 'Projects'}</span>
              </button>
            )}

            {onOpenSiteMapModal && (
              <button
                type="button"
                onClick={onOpenSiteMapModal}
                className={`snap-start min-h-[38px] px-3 rounded-xl font-bold flex items-center shrink-0 bg-slate-900/90 text-slate-300 border border-slate-800 ${btnMotion}`}
              >
                <span>{isAr ? 'الخريطة' : 'Map'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('workflow')}
              className={`snap-start min-h-[38px] px-3 rounded-xl font-bold flex items-center shrink-0 border ${btnMotion} ${
                activeTab === 'workflow'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                  : 'bg-slate-900/90 text-amber-300 border-slate-800'
              }`}
            >
              <span>{isAr ? 'الآلية' : 'Workflow'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('about')}
              className={`snap-start min-h-[38px] px-3 rounded-xl font-bold flex items-center shrink-0 border ${btnMotion} ${
                activeTab === 'about'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                  : 'bg-slate-900/90 text-slate-300 border-slate-800'
              }`}
            >
              <span>{isAr ? 'من نحن' : 'About'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('privacy')}
              className={`snap-start min-h-[38px] px-3 rounded-xl font-bold flex items-center shrink-0 border ${btnMotion} ${
                activeTab === 'privacy'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 font-black'
                  : 'bg-slate-900/90 text-slate-300 border-slate-800'
              }`}
            >
              <span>{isAr ? 'سياسة الخصوصية' : 'Privacy'}</span>
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
};
