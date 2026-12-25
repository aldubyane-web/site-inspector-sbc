/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Navbar, AppNavTab } from './components/Navbar';
import { VisionInspector } from './components/VisionInspector';
import { SystemBlueprintView } from './components/SystemBlueprintView';
import { SBCExplorer } from './components/SBCExplorer';
import { AboutUsView } from './components/AboutUsView';
import { PrivacyPolicyView } from './components/PrivacyPolicyView';
import { WorkflowMethodologyView } from './components/WorkflowMethodologyView';
import { OfficialReportModal } from './components/OfficialReportModal';
import { EngineeringFeaturesModal } from './components/EngineeringFeaturesModal';
import { OfficialDomainModal } from './components/OfficialDomainModal';
import { BlueprintLibraryView } from './components/BlueprintLibraryView';
import { ProjectBoardPage } from './bridge/ProjectBoardPage';
import { SiteMapSatelliteModal } from './components/SiteMapSatelliteModal';
import { SubscriptionInvoiceModal } from './components/SubscriptionInvoiceModal';
import { GooglePlayLaunchModal } from './components/GooglePlayLaunchModal';
import { AuthGate } from './components/AuthGate';
import { AccountProfileModal } from './components/AccountProfileModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SiteLogo } from './components/SiteLogo';
import { clearLegacyLocalGeminiKeys } from './services/geminiDirectClient';
import { useAuth } from './contexts/AuthContext';
import {
  InspectionResult,
  LibraryBlueprintItem,
  ProjectFile,
  RectificationFollowUpItem,
} from './types';
import { INITIAL_PROJECT_FILES } from './data/projectsData';
import { useI18n } from './i18n';

export default function App() {
  const { user, loading, syncInspectionSummary, syncBlueprintRecord } = useAuth();
  const [activeTab, setActiveTab] = useState<AppNavTab>('inspector');
  const [activeResult, setActiveResult] = useState<InspectionResult | null>(null);
  const [selectedLibraryBlueprint, setSelectedLibraryBlueprint] = useState<LibraryBlueprintItem | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [isProjectsSidebarOpen, setIsProjectsSidebarOpen] = useState<boolean>(false);
  const [isFeaturesModalOpen, setIsFeaturesModalOpen] = useState<boolean>(false);
  const [isDomainModalOpen, setIsDomainModalOpen] = useState<boolean>(false);
  const [isSiteMapModalOpen, setIsSiteMapModalOpen] = useState<boolean>(false);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState<boolean>(false);
  const [isGooglePlayModalOpen, setIsGooglePlayModalOpen] = useState<boolean>(false);
  const [accountModalState, setAccountModalState] = useState<{
    isOpen: boolean;
    tab: 'profile' | 'records';
  }>({ isOpen: false, tab: 'profile' });
  const [publicInfoModal, setPublicInfoModal] = useState<'about' | 'privacy' | null>(null);
  const [sbcSearchQuery, setSbcSearchQuery] = useState<string>('');
  const [pendingNcrPrefill, setPendingNcrPrefill] =
    useState<Partial<RectificationFollowUpItem> | null>(null);
  const [liveProjects, setLiveProjects] = useState<ProjectFile[]>(() => {
    try {
      const saved = localStorage.getItem('sbc_projects_dossiers');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return INITIAL_PROJECT_FILES;
  });
  const { dir, t, language } = useI18n();

  useEffect(() => {
    clearLegacyLocalGeminiKeys();
  }, []);

  // Admin dev settings can only be accessed with ?admin=true parameter, never shown to regular visitors
  const isAdmin =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('admin') === 'true';

  const handleStartInspection = () => {
    if (activeTab !== 'inspector') {
      setActiveTab('inspector');
    }
    setTimeout(() => {
      const el = document.getElementById('inspection-workspace');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  };

  if (loading) {
    return (
      <div
        dir={dir}
        className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col items-center justify-center gap-4 p-6"
      >
        <div className="p-2 rounded-2xl bg-[#090e1a] border border-amber-500/30">
          <SiteLogo variant="icon" theme="dark" size="md" />
        </div>
        <div className="text-sm font-black text-amber-400 font-serif">
          {language === 'ar' ? 'مراقب الموقع الهندسي' : 'Smart Site Inspector'}
        </div>
        <div className="text-xs text-slate-400 font-bold">
          {language === 'ar' ? 'جاري التحقق من جلسة الحساب...' : 'Verifying account session...'}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthGate
          onOpenAbout={() => setPublicInfoModal('about')}
          onOpenPrivacy={() => setPublicInfoModal('privacy')}
        />
        <OfflineIndicator />

        {publicInfoModal && (
          <div
            dir={dir}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setPublicInfoModal(null)}
          >
            <div
              className="w-full max-w-4xl bg-[#070b14] border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 bg-[#0b1222] border-b border-slate-800 flex items-center justify-between gap-3">
                <div className="text-sm font-black text-white font-serif">
                  {publicInfoModal === 'about'
                    ? language === 'ar'
                      ? 'من نحن — مراقب الموقع الهندسي'
                      : 'About Us — Smart Site Inspector'
                    : language === 'ar'
                    ? 'سياسة الخصوصية — مراقب الموقع الهندسي'
                    : 'Privacy Policy — Smart Site Inspector'}
                </div>
                <button
                  type="button"
                  onClick={() => setPublicInfoModal(null)}
                  aria-label={language === 'ar' ? 'إغلاق' : 'Close'}
                  className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white font-black text-lg flex items-center justify-center cursor-pointer"
                >
                  ×
                </button>
              </div>
              <div className="p-6 overflow-y-auto flex-1">
                {publicInfoModal === 'about' ? (
                  <AboutUsView isModal />
                ) : (
                  <PrivacyPolicyView isModal />
                )}
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <div
      dir={dir}
      className="min-h-screen bg-[#070b14] text-slate-100 font-sans flex flex-col selection:bg-amber-500/30 selection:text-amber-200 relative overflow-x-hidden"
    >
      {/* Background glow effects matching the theme */}
      <div className="fixed top-0 left-1/4 w-[600px] h-[350px] bg-amber-500/5 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="fixed top-20 right-1/4 w-[500px] h-[300px] bg-sky-600/5 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="fixed bottom-0 right-1/3 w-[700px] h-[400px] bg-amber-600/5 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Global Header */}
      <div className="print:hidden">
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          hasActiveResult={!!activeResult}
          onOpenReportModal={() => setIsReportModalOpen(true)}
          onOpenProjectsSidebar={() => {
            setActiveTab('inspector');
            setIsProjectsSidebarOpen(true);
          }}
          onOpenFeaturesModal={() => setIsFeaturesModalOpen(true)}
          onStartInspection={handleStartInspection}
          onOpenSiteMapModal={() => setIsSiteMapModalOpen(true)}
          onOpenAccountModal={(tab) => setAccountModalState({ isOpen: true, tab })}
        />
      </div>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16 print:hidden">
        {activeTab === 'inspector' && (
          <VisionInspector
            activeResult={activeResult}
            setActiveResult={setActiveResult}
            onReportGenerated={(res) => {
              setActiveResult(res);
              void syncInspectionSummary(res, selectedLibraryBlueprint?.name);
            }}
            onOpenReportModal={() => setIsReportModalOpen(true)}
            isProjectsSidebarOpen={isProjectsSidebarOpen}
            setIsProjectsSidebarOpen={setIsProjectsSidebarOpen}
            onOpenFeaturesModal={() => setIsFeaturesModalOpen(true)}
            selectedLibraryBlueprint={selectedLibraryBlueprint}
            onSelectLibraryBlueprint={(item) => {
              setSelectedLibraryBlueprint(item);
              if (item) {
                void syncBlueprintRecord(item);
              }
            }}
            onNavigateToLibrary={() => setActiveTab('blueprint_library')}
            onNavigateToSbc={(query) => {
              setSbcSearchQuery(query || '');
              setActiveTab('sbc');
            }}
            pendingNcrPrefill={pendingNcrPrefill}
            onClearPendingNcrPrefill={() => setPendingNcrPrefill(null)}
            onProjectsUpdated={setLiveProjects}
          />
        )}

        {/* Blueprint Library View */}
        {activeTab === 'blueprint_library' && (
          <BlueprintLibraryView
            onSelectForInspection={(item) => {
              setSelectedLibraryBlueprint(item);
              void syncBlueprintRecord(item);
              setActiveTab('inspector');
              handleStartInspection();
            }}
            onBackToInspection={() => {
              setActiveTab('inspector');
              handleStartInspection();
            }}
          />
        )}

        {activeTab === 'workflow' && (
          <WorkflowMethodologyView
            onStartInspection={handleStartInspection}
            onOpenAbout={() => setActiveTab('about')}
          />
        )}

        {activeTab === 'about' && (
          <AboutUsView
            onStartInspection={handleStartInspection}
            onOpenWorkflow={() => setActiveTab('workflow')}
            onOpenPrivacy={() => setActiveTab('privacy')}
          />
        )}

        {activeTab === 'privacy' && (
          <PrivacyPolicyView
            onOpenAbout={() => setActiveTab('about')}
            onStartInspection={handleStartInspection}
          />
        )}

        {activeTab === 'blueprint' && <SystemBlueprintView />}

        {/* Project Board — shared tasks view (bridge) */}
        {activeTab === 'project_board' && <ProjectBoardPage />}

        {activeTab === 'sbc' && (
          <SBCExplorer
            initialQuery={sbcSearchQuery}
            onCreateNcrFromClause={(clause) => {
              setPendingNcrPrefill({
                recordType: 'ncr',
                severity: clause.riskLevel || 'medium',
                title:
                  language === 'ar'
                    ? `تقرير عدم مطابقة — ${clause.title}`
                    : `NCR — ${clause.title}`,
                sbcCodeReference: `${clause.code} — ${clause.clauseNumber}`,
                clauseNumber: clause.clauseNumber,
                fullClauseText: clause.requirement,
                actionMethod:
                  language === 'ar'
                    ? `التحقق والمعالجة الميدانية وفق اشتراط ${clause.code} (${clause.clauseNumber}): ${clause.requirement}`
                    : `Verify and rectify per ${clause.code} (${clause.clauseNumber}): ${clause.requirement}`,
              });
              setActiveTab('inspector');
            }}
          />
        )}
      </main>

      {/* Account Profile & Isolated Records Modal */}
      <AccountProfileModal
        isOpen={accountModalState.isOpen}
        initialTab={accountModalState.tab}
        onClose={() => setAccountModalState((prev) => ({ ...prev, isOpen: false }))}
        onOpenLocalArchive={() => {
          setActiveTab('inspector');
          setIsProjectsSidebarOpen(true);
        }}
      />

      {/* Official Certified Report Modal */}
      <OfficialReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        result={activeResult}
        selectedBlueprint={selectedLibraryBlueprint}
      />

      {/* Comprehensive Engineering Features Modal */}
      <EngineeringFeaturesModal
        isOpen={isFeaturesModalOpen}
        onClose={() => setIsFeaturesModalOpen(false)}
        onStartInspection={() => {
          setIsFeaturesModalOpen(false);
          handleStartInspection();
        }}
      />

      {/* Global Site Map & Satellite Viewer Tool Modal */}
      <SiteMapSatelliteModal
        isOpen={isSiteMapModalOpen}
        onClose={() => setIsSiteMapModalOpen(false)}
        projects={liveProjects}
        onSelectProject={() => setActiveTab('inspector')}
        currentLocationName={
          activeResult?.siteMapData?.locationName || activeResult?.nasaSpaceData?.location.name
        }
        currentLatitude={
          activeResult?.siteMapData?.latitude ||
          activeResult?.nasaSpaceData?.location.latitude ||
          24.5532
        }
        currentLongitude={
          activeResult?.siteMapData?.longitude ||
          activeResult?.nasaSpaceData?.location.longitude ||
          39.7051
        }
        initialMarkers={activeResult?.siteMapData?.markers}
        initialVectors={activeResult?.siteMapData?.vectors}
        onApplySiteLocation={(data) => {
          if (activeResult) {
            setActiveResult({
              ...activeResult,
              siteMapData: data,
            });
          }
        }}
      />

      {/* Administrative / Developer Modals (Only rendered when ?admin=true is present) */}
      {isAdmin && (
        <>
          <OfficialDomainModal
            isOpen={isDomainModalOpen}
            onClose={() => setIsDomainModalOpen(false)}
          />
          <SubscriptionInvoiceModal
            isOpen={isInvoiceModalOpen}
            onClose={() => setIsInvoiceModalOpen(false)}
            defaultEmail="Ahmed@alzubyani.com"
          />
          <GooglePlayLaunchModal
            isOpen={isGooglePlayModalOpen}
            onClose={() => setIsGooglePlayModalOpen(false)}
            onOpenDomainModal={() => {
              setIsGooglePlayModalOpen(false);
              setIsDomainModalOpen(true);
            }}
          />
        </>
      )}

      {/* Offline Status Indicator */}
      <OfflineIndicator />

      {/* Global Footer */}
      <footer className="bg-[#0b1020]/90 border-t border-slate-800/80 text-slate-400 text-xs py-8 print:hidden mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-slate-950 flex items-center justify-center font-black text-xs shadow-md shadow-amber-500/20 shrink-0">
              SBC
            </div>
            <div>
              <p className="text-slate-200 font-bold">{t('footerDesc')}</p>
              <p className="text-slate-500 text-[11px]">
                {language === 'ar'
                  ? 'تطوير أحمد الذبياني — المدينة المنورة، المملكة العربية السعودية | Ahmed@alzubyani.com | alzubyani.com'
                  : 'Developed by Ahmed Al-Zubyani — Al Madinah, Saudi Arabia | Ahmed@alzubyani.com | alzubyani.com'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-400 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('about')}
              className="hover:text-amber-400 transition-colors cursor-pointer font-bold"
            >
              {language === 'ar' ? 'من نحن' : 'About Us'}
            </button>
            <span className="text-slate-700">•</span>
            <button
              type="button"
              onClick={() => setActiveTab('privacy')}
              className="hover:text-emerald-400 transition-colors cursor-pointer font-bold"
            >
              {language === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy'}
            </button>
            <span className="text-slate-700">•</span>
            <button
              type="button"
              onClick={() => setActiveTab('workflow')}
              className="hover:text-sky-400 transition-colors cursor-pointer"
            >
              {language === 'ar' ? 'آلية العمل' : 'Workflow'}
            </button>
            <span className="text-slate-700">•</span>
            <button
              type="button"
              onClick={() => setActiveTab('blueprint')}
              className="hover:text-sky-400 transition-colors cursor-pointer"
            >
              {language === 'ar' ? 'المخطط الهندسي' : 'Architecture'}
            </button>
            <span className="text-slate-700">•</span>
            <button
              type="button"
              onClick={() => setActiveTab('sbc')}
              className="hover:text-amber-300 transition-colors cursor-pointer"
            >
              {language === 'ar' ? 'كود SBC' : 'SBC Code'}
            </button>
            <span className="text-slate-700">•</span>
            <span className="text-amber-400 font-bold">{t('nationalCommittee')}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
