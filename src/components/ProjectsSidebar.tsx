import React, { useState } from 'react';

import { ProjectFile, SavedInspectionRecord, InspectionResult } from '../types';
import { useI18n } from '../i18n';
import { SiteLogo } from './SiteLogo';
import { safeTodayDateString } from '../utils/dateUtils';
import { StandardsAndCodesSection } from './StandardsAndCodesSection';
import { exportInspectionsCsv } from '../utils/exportUtils';

interface ProjectsSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  projects: ProjectFile[];
  activeProjectId: string;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (newProject: ProjectFile) => void;
  onUpdateProject?: (updatedProject: ProjectFile) => void;
  onDeleteProject?: (projectId: string) => void;
  allHistoryRecords: SavedInspectionRecord[];
  onRecallReport: (record: SavedInspectionRecord) => void;
  onDeleteReportRecord?: (recordId: string) => void;
  initialTab?: 'projects' | 'history' | 'create' | 'standards';
  onNavigateToSbcExplorer?: (query?: string) => void;
}

export const ProjectsSidebar: React.FC<ProjectsSidebarProps> = ({
  isOpen,
  onClose,
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  allHistoryRecords,
  onRecallReport,
  onDeleteReportRecord,
  initialTab = 'projects',
  onNavigateToSbcExplorer,
}) => {
  const { language, dir } = useI18n();
  const isRuya = typeof window !== 'undefined' && window.location.hostname.includes('ruya');
  const [activeTab, setActiveTab] = useState<'projects' | 'history' | 'create' | 'standards'>(
    initialTab && (!isRuya || initialTab !== 'standards') ? initialTab : 'projects'
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedFilterProjectId, setSelectedFilterProjectId] = useState<string>('all');
  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    type: 'project' | 'report';
    id: string;
    label: string;
  } | null>(null);

  React.useEffect(() => {
    if (isOpen && initialTab) {
      if (initialTab === 'standards' && isRuya) {
        setActiveTab('projects');
      } else {
        setActiveTab(initialTab);
      }
    }
  }, [initialTab, isOpen, isRuya]);

  // New project form state
  const [name, setName] = useState<string>('');
  const [code, setCode] = useState<string>('PRJ-' + Math.floor(1000 + Math.random() * 9000));
  const [entity, setEntity] = useState<string>('الجهة المالكة للمشروع');
  const [city, setCity] = useState<string>('المدينة المنورة');
  const [location, setLocation] = useState<string>('المدينة المنورة - المملكة العربية السعودية');
  const [latitude, setLatitude] = useState<number>(24.5532);
  const [longitude, setLongitude] = useState<number>(39.7051);
  const [progressPercent, setProgressPercent] = useState<number>(35);
  const [contractor, setContractor] = useState<string>('');
  const [consultant, setConsultant] = useState<string>('مكتب الذبياني للاستشارات الهندسية');
  const [inspector, setInspector] = useState<string>('م. أحمد هليل الذبياني');
  const [permit, setPermit] = useState<string>('BLD-2026-' + Math.floor(10000 + Math.random() * 90000));
  const [stage, setStage] = useState<string>('استلام حديد تسليح وقوالب الأعمدة قبل الصب');
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<ProjectFile>>({});

  if (!isOpen) return null;

  const showNotification = (msg: string) => {
    setNotificationMsg(msg);
    setTimeout(() => setNotificationMsg(null), 3500);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const today = safeTodayDateString();
    const newProject: ProjectFile = {
      id: 'proj-' + Date.now(),
      name: name.trim(),
      projectCode: code.trim(),
      code: code.trim(),
      companyOrEntity: entity.trim(),
      owner: entity.trim(),
      city: city.trim() || undefined,
      location: location.trim(),
      latitude: Number(latitude) || 24.5532,
      longitude: Number(longitude) || 39.7051,
      progressPercent: Math.max(0, Math.min(100, Number(progressPercent) || 0)),
      contractor: contractor.trim(),
      consultant: consultant.trim(),
      inspectorName: inspector.trim(),
      permitNumber: permit.trim(),
      stage: stage.trim(),
      statusClassification: 'in_progress',
      complianceScore: 100,
      activeBlueprintTitle: 'لوحة إنشائية تنفيذية معتمدة',
      inspectionsCount: 0,
      openFindingsCount: 0,
      resolvedFindingsCount: 0,
      createdAt: today,
      lastUpdated: today,
      inspectionHistory: [],
      rectificationLog: [],
    };

    onCreateProject(newProject);
    showNotification(
      language === 'ar'
        ? `تم حفظ المشروع (${newProject.name}) وتاريخه بنجاح!`
        : `Project (${newProject.name}) saved successfully!`
    );
    setName('');
    setActiveTab('projects');
  };

  const handleSaveProjectEdit = (proj: ProjectFile) => {
    if (!onUpdateProject || !editDraft.name?.trim()) return;
    const today = safeTodayDateString();
    const updated: ProjectFile = {
      ...proj,
      name: editDraft.name.trim(),
      projectCode: (editDraft.projectCode || proj.projectCode).trim(),
      code: (editDraft.projectCode || proj.projectCode).trim(),
      city: editDraft.city?.trim() || proj.city,
      location: (editDraft.location || proj.location).trim(),
      contractor: (editDraft.contractor ?? proj.contractor).trim(),
      consultant: (editDraft.consultant ?? proj.consultant).trim(),
      inspectorName: (editDraft.inspectorName || proj.inspectorName).trim(),
      stage: (editDraft.stage || proj.stage).trim(),
      latitude: editDraft.latitude !== undefined ? Number(editDraft.latitude) : proj.latitude,
      longitude: editDraft.longitude !== undefined ? Number(editDraft.longitude) : proj.longitude,
      progressPercent:
        editDraft.progressPercent !== undefined
          ? Math.max(0, Math.min(100, Number(editDraft.progressPercent)))
          : proj.progressPercent,
      lastUpdated: today,
    };
    onUpdateProject(updated);
    setEditingProjectId(null);
    showNotification(
      language === 'ar'
        ? `تم تحديث بيانات مشروع (${updated.name}) بنجاح`
        : `Updated project (${updated.name})`
    );
  };

  // Filter projects by search
  const filteredProjects = projects.filter((p) => {
    const q = searchQuery.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.projectCode.toLowerCase().includes(q) ||
      p.location.toLowerCase().includes(q) ||
      p.permitNumber.toLowerCase().includes(q)
    );
  });

  // Filter history records
  const filteredRecords = allHistoryRecords.filter((rec) => {
    if (selectedFilterProjectId !== 'all') {
      const targetProj = projects.find((p) => p.id === selectedFilterProjectId);
      if (targetProj && rec.projectName !== targetProj.name) {
        return false;
      }
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      rec.title.toLowerCase().includes(q) ||
      rec.projectName.toLowerCase().includes(q) ||
      (rec.location && rec.location.toLowerCase().includes(q))
    );
  });

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 overflow-hidden bg-slate-950/70 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
    >
      {/* Click backdrop to close */}
      <div className="flex-1 cursor-pointer" onClick={onClose} />

      {/* Sidebar Panel */}
      <div className="w-full sm:w-[540px] md:w-[600px] bg-[#0b1020] text-white flex flex-col h-full shadow-2xl border-s border-slate-800 relative z-10">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-[#0d1428] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-black text-white font-serif">
                  {activeTab === 'standards'
                    ? (language === 'ar' ? 'المعايير والكودات الهندسية' : 'Engineering Standards & Codes')
                    : (language === 'ar' ? 'المشاريع والتقارير السابقة' : 'Projects & Past Reports')}
                </h3>
                {activeTab !== 'standards' ? (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold border border-amber-500/30">
                    {projects.length} {language === 'ar' ? 'مشاريع' : 'Projects'}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-bold border border-sky-500/30">
                    {language === 'ar' ? 'كود SBC المعتمد' : 'SBC Certified'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                {activeTab === 'standards'
                  ? (language === 'ar'
                      ? 'الكود السعودي SBC • الكود الأمريكي • مقارنة المعايير'
                      : 'Saudi Code SBC • American Code • Code Comparison')
                  : (language === 'ar'
                      ? 'حفظ كل مشروع ببياناته وتاريخه واستدعاء أي تقرير سابق'
                      : 'Save project records with dates and recall past reports')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-all cursor-pointer"
            title={language === 'ar' ? 'إغلاق القائمة' : 'Close Sidebar'}
          >
            <span className="text-base leading-none font-bold">×</span>
          </button>
        </div>

        {/* Notification Toast */}
        {notificationMsg && (
          <div className="bg-emerald-950/90 border-b border-emerald-500 text-emerald-200 text-xs px-4 py-2 flex items-center gap-2">
            
            <span>{notificationMsg}</span>
          </div>
        )}

        {/* In-App Delete Confirmation Banner (Replaces browser confirm) */}
        {pendingDelete && (
          <div className="bg-rose-950/95 border-b border-rose-500/60 px-4 py-3 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-rose-100">
              
              <span>
                {pendingDelete.type === 'project'
                  ? (language === 'ar' ? `هل أنت متأكد من حذف مشروع (${pendingDelete.label})؟` : `Delete project (${pendingDelete.label})?`)
                  : (language === 'ar' ? `هل أنت متأكد من حذف التقرير (${pendingDelete.label}) من الأرشيف؟` : `Delete report (${pendingDelete.label}) from archive?`)}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (pendingDelete.type === 'project' && onDeleteProject) {
                    onDeleteProject(pendingDelete.id);
                    showNotification(language === 'ar' ? 'تم حذف المشروع بنجاح' : 'Project deleted');
                  } else if (pendingDelete.type === 'report' && onDeleteReportRecord) {
                    onDeleteReportRecord(pendingDelete.id);
                    showNotification(language === 'ar' ? 'تم حذف التقرير' : 'Report deleted');
                  }
                  setPendingDelete(null);
                }}
                className="min-h-[32px] px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer"
              >
                {language === 'ar' ? 'تأكيد الحذف' : 'Delete'}
              </button>
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="min-h-[32px] px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer"
              >
                {language === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        )}

        {/* Navigation Tabs (تكبير الأيقونات والخطوط والمسافات ووضوح تام للجوال) */}
        <div className="px-3 sm:px-4 pt-2.5 pb-2 bg-[#0d1428]/60 border-b border-slate-800/80">
          <div className={`grid gap-1.5 ${isRuya ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
            <button
              onClick={() => setActiveTab('projects')}
              className={`py-2 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'projects'
                  ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                  : 'bg-slate-900/60 text-slate-300 hover:bg-slate-800'
              }`}
            >
              
              <span className="truncate">{language === 'ar' ? 'المشاريع' : 'Projects'}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 shrink-0">
                {projects.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('history')}
              className={`py-2 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                  : 'bg-slate-900/60 text-slate-300 hover:bg-slate-800'
              }`}
            >
              
              <span className="truncate">{language === 'ar' ? 'التقارير السابقة' : 'Reports'}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 shrink-0">
                {allHistoryRecords.length}
              </span>
            </button>

            {/* قسم المعايير والكودات لـ مراقب الموقع الهندسي فقط — محجوب تماماً في تطبيق الرؤيا */}
            {!isRuya && (
              <button
                id="sidebar-tab-standards"
                onClick={() => setActiveTab('standards')}
                className={`py-2 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'standards'
                    ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-md font-black ring-1 ring-sky-300/50'
                    : 'bg-slate-900/60 text-sky-300 hover:bg-slate-800 border border-sky-500/20'
                }`}
                title={language === 'ar' ? 'المعايير والكودات: كود SBC والكود الأمريكي ومقارنة المعايير' : 'Engineering Standards & Codes'}
              >
                
                <span className="truncate">{language === 'ar' ? 'المعايير والكودات' : 'Codes'}</span>
              </button>
            )}

            <button
              onClick={() => setActiveTab('create')}
              className={`min-h-[38px] py-2 px-2 rounded-xl text-xs font-bold transition-all duration-150 ease-out active:scale-[0.97] flex items-center justify-center gap-1 cursor-pointer ${
                activeTab === 'create'
                  ? 'bg-emerald-500 text-slate-950 font-black shadow-md'
                  : 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-900/60'
              }`}
              title={language === 'ar' ? 'حفظ مشروع جديد' : 'New Project'}
            >
              
              <span className="truncate">{language === 'ar' ? 'مشروع جديد' : 'New'}</span>
            </button>
          </div>
        </div>

        {/* Search & Sub-filters (Visible in projects & history tabs only) */}
        {activeTab !== 'create' && activeTab !== 'standards' && (
          <div className="p-3 bg-[#0a0f1d] border-b border-slate-800/80 space-y-2">
            <div className="relative">
              
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === 'projects'
                    ? (language === 'ar' ? 'بحث بالاسم، كود المشروع، الرخصة أو الموقع...' : 'Search by name, code, permit or location...')
                    : (language === 'ar' ? 'بحث في أرشيف التقارير السابقة...' : 'Search past reports archive...')
                }
                className="w-full bg-slate-900/90 text-white text-xs ps-9 pe-3 py-2 rounded-xl border border-slate-700 focus:outline-none focus:border-amber-500 placeholder:text-slate-500"
              />
            </div>

            {activeTab === 'history' && projects.length > 1 && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400 text-[11px] shrink-0 font-bold">
                  {language === 'ar' ? 'تصفية حسب المشروع:' : 'Filter Project:'}
                </span>
                <select
                  value={selectedFilterProjectId}
                  onChange={(e) => setSelectedFilterProjectId(e.target.value)}
                  className="bg-slate-900 text-amber-300 text-xs py-1 px-2 rounded-lg border border-slate-700 flex-1 focus:outline-none"
                >
                  <option value="all">{language === 'ar' ? 'جميع المشاريع' : 'All Projects'}</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* Body Content */}
        {!isRuya && activeTab === 'standards' ? (
          <StandardsAndCodesSection
            onOpenFullSbcExplorer={(query) => {
              onClose();
              if (onNavigateToSbcExplorer) {
                onNavigateToSbcExplorer(query);
              }
            }}
          />
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {/* ======================================================== */}
            {/* TAB 1: PROJECTS DIRECTORY                                */}
            {/* ======================================================== */}
            {activeTab === 'projects' && (
            <div className="space-y-3">
              {filteredProjects.length === 0 ? (
                <div className="p-8 text-center space-y-3 bg-slate-900/40 rounded-2xl border border-slate-800">
                  
                  <p className="text-slate-400 text-xs">
                    {language === 'ar' ? 'لا توجد مشاريع مطابقة للبحث' : 'No matching projects found'}
                  </p>
                  <button
                    onClick={() => setActiveTab('create')}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer"
                  >
                    
                    <span>{language === 'ar' ? 'إنشاء وحفظ مشروع جديد' : 'Create New Project'}</span>
                  </button>
                </div>
              ) : (
                filteredProjects.map((proj) => {
                  const isActive = proj.id === activeProjectId;
                  const projectHistory = allHistoryRecords.filter((r) => r.projectName === proj.name);

                  return (
                    <div
                      key={proj.id}
                      className={`p-4 rounded-2xl border transition-all space-y-3 ${
                        isActive
                          ? 'bg-gradient-to-b from-[#141f36] to-[#0f172a] border-amber-500/80 shadow-lg shadow-amber-950/20'
                          : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {/* Project Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                              <span>{proj.name}</span>
                            </h4>
                            {isActive && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 font-black text-[10px]">
                                {language === 'ar' ? 'المشروع النشط حالياً' : 'ACTIVE'}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono mt-1">
                            <span>كود: {proj.projectCode}</span>
                            <span>•</span>
                            <span>رخصة: {proj.permitNumber}</span>
                          </div>
                        </div>

                        {/* Compliance Score Badge */}
                        <div className="text-end shrink-0">
                          <span
                            className={`px-2 py-1 rounded-lg text-xs font-black font-mono inline-block ${
                              proj.complianceScore >= 90
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : proj.complianceScore >= 60
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            }`}
                          >
                            {proj.complianceScore}%
                          </span>
                        </div>
                      </div>

                      {/* Project Metadata Matrix */}
                      <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
                        <div className="flex items-center gap-1.5 text-slate-300">
                          
                          <span className="truncate">{proj.location}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-300">
                          
                          <span className="truncate">{proj.contractor}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-300">
                          
                          <span className="truncate">{proj.inspectorName}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-300">
                          
                          <span className="truncate">
                            {language === 'ar' ? 'تاريخ الحفظ: ' : 'Date: '}
                            <span className="font-mono text-slate-200">{proj.createdAt || proj.lastUpdated}</span>
                          </span>
                        </div>
                      </div>

                      {/* Current Stage */}
                      <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
                        <span className="text-amber-400 font-bold">{language === 'ar' ? 'المرحلة: ' : 'Stage: '}</span>
                        <span className="text-slate-200">{proj.stage}</span>
                      </div>

                      {/* Associated Past Reports Summary */}
                      <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px]">
                        <span className="text-slate-400 flex items-center gap-1">
                          
                          <span>
                            {projectHistory.length} {language === 'ar' ? 'تقارير فحص محفوظة' : 'Saved Reports'}
                          </span>
                        </span>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {/* Recall past reports for this project */}
                          {projectHistory.length > 0 && (
                            <button
                              onClick={() => {
                                setSelectedFilterProjectId(proj.id);
                                setActiveTab('history');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-sky-950/60 hover:bg-sky-900/80 text-sky-300 border border-sky-600/40 text-[11px] font-bold flex items-center gap-1"
                            >
                              <span>{language === 'ar' ? 'استدعاء التقارير' : 'Recall Reports'}</span>
                            </button>
                          )}

                          {onUpdateProject && (
                            <button
                              type="button"
                              onClick={() => {
                                if (editingProjectId === proj.id) {
                                  setEditingProjectId(null);
                                } else {
                                  setEditingProjectId(proj.id);
                                  setEditDraft({
                                    name: proj.name,
                                    projectCode: proj.projectCode,
                                    city: proj.city || '',
                                    location: proj.location,
                                    contractor: proj.contractor,
                                    consultant: proj.consultant,
                                    inspectorName: proj.inspectorName,
                                    stage: proj.stage,
                                    latitude: proj.latitude ?? 24.5532,
                                    longitude: proj.longitude ?? 39.7051,
                                    progressPercent: proj.progressPercent ?? 50,
                                  });
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              {language === 'ar' ? 'تعديل' : 'Edit'}
                            </button>
                          )}

                          {/* Select / Activate Project */}
                          {!isActive ? (
                            <button
                              onClick={() => {
                                onSelectProject(proj.id);
                                showNotification(
                                  language === 'ar'
                                    ? `تم تفعيل مشروع (${proj.name}) بنجاح!`
                                    : `Project (${proj.name}) activated!`
                                );
                              }}
                              className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] transition-all cursor-pointer"
                            >
                              {language === 'ar' ? 'تفعيل المشروع' : 'Activate'}
                            </button>
                          ) : (
                            <span className="text-emerald-400 font-bold flex items-center gap-1">
                              <span>{language === 'ar' ? 'النشط حالياً' : 'Active'}</span>
                            </span>
                          )}

                          {/* Delete if multiple projects exist */}
                          {projects.length > 1 && onDeleteProject && (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDelete({
                                  type: 'project',
                                  id: proj.id,
                                  label: proj.name,
                                })
                              }
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center p-1.5 rounded-lg hover:bg-rose-950/50 text-slate-500 hover:text-rose-400 transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer"
                              title={language === 'ar' ? 'حذف المشروع' : 'Delete Project'}
                            >
                              <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {editingProjectId === proj.id && (
                        <div className="mt-3 pt-3 border-t border-slate-800 space-y-2.5 bg-slate-950/70 p-3 rounded-xl">
                          <div className="text-[11px] font-black text-amber-300">
                            {language === 'ar' ? 'تعديل بيانات المشروع' : 'Edit Project Details'}
                          </div>
                          <input
                            type="text"
                            value={editDraft.name || ''}
                            onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                            placeholder={language === 'ar' ? 'اسم المشروع' : 'Project Name'}
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={editDraft.city || ''}
                              onChange={(e) => setEditDraft({ ...editDraft, city: e.target.value })}
                              placeholder={language === 'ar' ? 'المدينة' : 'City'}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                            />
                            <input
                              type="text"
                              value={editDraft.location || ''}
                              onChange={(e) => setEditDraft({ ...editDraft, location: e.target.value })}
                              placeholder={language === 'ar' ? 'الموقع' : 'Location'}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={editDraft.contractor || ''}
                              onChange={(e) => setEditDraft({ ...editDraft, contractor: e.target.value })}
                              placeholder={language === 'ar' ? 'المقاول' : 'Contractor'}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                            />
                            <input
                              type="text"
                              value={editDraft.consultant || ''}
                              onChange={(e) => setEditDraft({ ...editDraft, consultant: e.target.value })}
                              placeholder={language === 'ar' ? 'الاستشاري' : 'Consultant'}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                            />
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <input
                              type="number"
                              step="0.0001"
                              value={editDraft.latitude ?? 24.5532}
                              onChange={(e) => setEditDraft({ ...editDraft, latitude: Number(e.target.value) })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono text-cyan-300"
                              title="Latitude"
                            />
                            <input
                              type="number"
                              step="0.0001"
                              value={editDraft.longitude ?? 39.7051}
                              onChange={(e) => setEditDraft({ ...editDraft, longitude: Number(e.target.value) })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono text-cyan-300"
                              title="Longitude"
                            />
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={editDraft.progressPercent ?? 50}
                              onChange={(e) => setEditDraft({ ...editDraft, progressPercent: Number(e.target.value) })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono text-emerald-300"
                              title="Progress %"
                            />
                          </div>
                          <input
                            type="text"
                            value={editDraft.stage || ''}
                            onChange={(e) => setEditDraft({ ...editDraft, stage: e.target.value })}
                            placeholder={language === 'ar' ? 'المرحلة الإنشائية' : 'Stage'}
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingProjectId(null)}
                              className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                            >
                              {language === 'ar' ? 'إلغاء' : 'Cancel'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveProjectEdit(proj)}
                              className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                            >
                              {language === 'ar' ? 'حفظ التعديلات' : 'Save Changes'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 2: RECALL PAST REPORTS ARCHIVE                       */}
          {/* ======================================================== */}
          {activeTab === 'history' && (
            <div className="space-y-3">
              {filteredRecords.length > 0 && (
                <div className="flex items-center justify-between gap-2 pb-1">
                  <span className="text-[11px] text-slate-400 font-bold">
                    {language === 'ar' ? `السجل: ${filteredRecords.length} تقارير` : `Archive: ${filteredRecords.length} reports`}
                  </span>
                  <button
                    type="button"
                    onClick={() => exportInspectionsCsv(filteredRecords, language)}
                    className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-[11px] font-bold cursor-pointer"
                  >
                    {language === 'ar' ? 'تصدير CSV' : 'Export CSV'}
                  </button>
                </div>
              )}
              {filteredRecords.length === 0 ? (
                <div className="p-8 text-center space-y-3 bg-slate-900/40 rounded-2xl border border-slate-800">
                  
                  <p className="text-slate-400 text-xs">
                    {language === 'ar'
                      ? 'لا توجد تقارير فحص سابقة محفوظة لهذا الاختيار'
                      : 'No past inspection reports found'}
                  </p>
                  <p className="text-slate-500 text-[11px]">
                    {language === 'ar'
                      ? 'عند إجراء أي فحص ميداني وتصدير التقرير، يتم أرشفته هنا تلقائياً لسهولة استدعائه لاحقاً'
                      : 'When an inspection is run, it is archived here for quick recall'}
                  </p>
                </div>
              ) : (
                filteredRecords.map((rec) => {
                  const isReject = rec.status?.includes('مرفوض') || rec.status?.toLowerCase().includes('reject');
                  const isCond = rec.status?.includes('تحفظات') || rec.status?.toLowerCase().includes('conditional');

                  return (
                    <div
                      key={rec.id}
                      className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-amber-500/50 transition-all space-y-3 group shadow-md"
                    >
                      {/* Report Title & Metadata */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-amber-400 font-mono block">
                            {rec.id}
                          </span>
                          <h4 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-300 transition-colors">
                            {rec.title}
                          </h4>
                          <div className="text-[11px] text-slate-400 flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-slate-300">{rec.projectName}</span>
                            <span>•</span>
                            <span className="flex items-center gap-1 font-mono text-slate-400">
                              
                              <span>{rec.dateFormatted || rec.timestamp.slice(0, 16)}</span>
                            </span>
                          </div>
                        </div>

                        {/* Status & Compliance Badge */}
                        <div className="text-end shrink-0 space-y-1">
                          <div
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-block border ${
                              isReject
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                : isCond
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            }`}
                          >
                            {rec.status || (language === 'ar' ? 'مكتمل' : 'Completed')}
                          </div>
                          <div className="text-xs font-black font-mono text-slate-200">
                            {rec.complianceScore}%
                          </div>
                        </div>
                      </div>

                      {/* Defects Quick Count */}
                      <div className="flex items-center gap-3 text-[10px] bg-slate-950/50 p-2 rounded-xl border border-slate-800">
                        <span className="text-slate-400 font-bold">{language === 'ar' ? 'النتائج:' : 'Defects:'}</span>
                        <span className="text-rose-400 font-bold">
                           {rec.criticalDefectsCount || rec.criticalCount || 0} {language === 'ar' ? 'حرج' : 'Critical'}
                        </span>
                        <span className="text-amber-400 font-bold">
                           {rec.mediumDefectsCount || rec.mediumCount || 0} {language === 'ar' ? 'متوسط' : 'Medium'}
                        </span>
                        <span className="text-purple-400 font-bold">
                           {rec.minorDefectsCount || rec.minorCount || 0} {language === 'ar' ? 'بسيط' : 'Minor'}
                        </span>
                      </div>

                      {/* Action Buttons: RECALL REPORT (استدعاء التقرير) */}
                      <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                        <div className="text-[10px] text-slate-400">
                          {language === 'ar' ? 'متاح للاستدعاء والتصدير المباشر' : 'Ready to recall and export'}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onRecallReport(rec);
                              showNotification(
                                language === 'ar'
                                  ? `تم استدعاء التقرير (${rec.title}) بنجاح للمعاينة والاعتماد!`
                                  : `Report (${rec.title}) recalled successfully!`
                              );
                            }}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-md flex items-center gap-1.5 transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer"
                            title={language === 'ar' ? 'استدعاء التقرير وتحميله في شاشة الفحص' : 'Recall and load report into active inspector'}
                          >
                            
                            <span>{language === 'ar' ? 'استدعاء التقرير' : 'Recall Report'}</span>
                          </button>

                          {onDeleteReportRecord && (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDelete({
                                  type: 'report',
                                  id: rec.id,
                                  label: rec.title,
                                })
                              }
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center p-1.5 rounded-lg hover:bg-rose-950/60 text-slate-500 hover:text-rose-400 transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer"
                              title={language === 'ar' ? 'حذف من الأرشيف' : 'Delete'}
                            >
                              <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 3: CREATE & SAVE NEW PROJECT WITH DATA & DATE        */}
          {/* ======================================================== */}
          {activeTab === 'create' && (
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950/50 to-teal-950/30 border border-emerald-500/30 space-y-1">
                <h4 className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  
                  <span>{language === 'ar' ? 'حفظ مشروع هندسي جديد ببياناته وتاريخه' : 'Save New Project File with Dates'}</span>
                </h4>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {language === 'ar'
                    ? 'يتم حفظ بيانات المشروع وتاريخ إنشائه محلياً لربط كافة التقارير الفنية والمطابقات الميدانية به.'
                    : 'Saves project metadata and creation date permanently to associate all future inspection reports.'}
                </p>
              </div>

              <div className="space-y-3 bg-slate-900/80 p-4 rounded-2xl border border-slate-800">
                {/* Project Name */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-amber-400 block">
                    {language === 'ar' ? 'اسم المشروع الإنشائي *' : 'Project Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={language === 'ar' ? 'مثال: برج اليمامة السكني والتجاري' : 'e.g. Al-Yamamah Residential Tower'}
                    className="w-full bg-slate-950 text-white text-xs px-3 py-2 rounded-xl border border-slate-700 focus:outline-none focus:border-amber-500"
                  />
                </div>

                {/* Project Code & Permit Number */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 block">
                      {language === 'ar' ? 'كود المشروع' : 'Project Code'}
                    </label>
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      className="w-full bg-slate-950 text-white text-xs px-3 py-2 rounded-xl border border-slate-700 font-mono focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 block">
                      {language === 'ar' ? 'رقم رخصة البناء' : 'Building Permit #'}
                    </label>
                    <input
                      type="text"
                      value={permit}
                      onChange={(e) => setPermit(e.target.value)}
                      className="w-full bg-slate-950 text-white text-xs px-3 py-2 rounded-xl border border-slate-700 font-mono focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                {/* Company / Entity */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-300 block">
                    {language === 'ar' ? 'الجهة المالكة / المطور' : 'Owner / Developer Entity'}
                  </label>
                  <input
                    type="text"
                    value={entity}
                    onChange={(e) => setEntity(e.target.value)}
                    className="w-full bg-slate-950 text-white text-xs px-3 py-2 rounded-xl border border-slate-700 focus:outline-none focus:border-amber-500"
                  />
                </div>

                {/* City & Location */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 block">
                      {language === 'ar' ? 'المدينة' : 'City'}
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full bg-slate-950 text-white text-xs px-3 py-2 rounded-xl border border-slate-700 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 block">
                      {language === 'ar' ? 'الموقع الجغرافي / الحي' : 'District / Site Address'}
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full bg-slate-950 text-white text-xs px-3 py-2 rounded-xl border border-slate-700 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                {/* Coordinates & Progress */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 block">Latitude</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={latitude}
                      onChange={(e) => setLatitude(Number(e.target.value))}
                      className="w-full bg-slate-950 text-cyan-300 text-xs px-3 py-2 rounded-xl border border-slate-700 font-mono focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 block">Longitude</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={longitude}
                      onChange={(e) => setLongitude(Number(e.target.value))}
                      className="w-full bg-slate-950 text-cyan-300 text-xs px-3 py-2 rounded-xl border border-slate-700 font-mono focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 block">
                      {language === 'ar' ? 'الإنجاز %' : 'Progress %'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={progressPercent}
                      onChange={(e) => setProgressPercent(Number(e.target.value))}
                      className="w-full bg-slate-950 text-emerald-300 text-xs px-3 py-2 rounded-xl border border-slate-700 font-mono focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                {/* Contractor & Consultant */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 block">
                      {language === 'ar' ? 'المقاول المنفذ' : 'Main Contractor'}
                    </label>
                    <input
                      type="text"
                      value={contractor}
                      onChange={(e) => setContractor(e.target.value)}
                      placeholder={language === 'ar' ? 'المقاول المنفذ' : 'Contractor'}
                      className="w-full bg-slate-950 text-white text-xs px-3 py-2 rounded-xl border border-slate-700 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 block">
                      {language === 'ar' ? 'الاستشاري المشرف' : 'Consultant'}
                    </label>
                    <input
                      type="text"
                      value={consultant}
                      onChange={(e) => setConsultant(e.target.value)}
                      className="w-full bg-slate-950 text-white text-xs px-3 py-2 rounded-xl border border-slate-700 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                {/* Governing Standard */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-300 block">
                    {language === 'ar' ? 'المرجع القياسي المعتمد' : 'Governing Standard'}
                  </label>
                  <input
                    type="text"
                    value={language === 'ar' ? 'كود البناء السعودي (SBC)' : 'Saudi Building Code (SBC)'}
                    readOnly
                    className="w-full bg-slate-900/80 text-emerald-400 font-bold text-xs px-3 py-2 rounded-xl border border-emerald-500/30 focus:outline-none"
                  />
                </div>

                {/* Supervising Inspector Name */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-300 block">
                    {language === 'ar' ? 'اسم المهندس المشرف / الفاحص' : 'Supervising Engineer'}
                  </label>
                  <input
                    type="text"
                    value={inspector}
                    onChange={(e) => setInspector(e.target.value)}
                    className="w-full bg-slate-950 text-white text-xs px-3 py-2 rounded-xl border border-slate-700 focus:outline-none focus:border-amber-500"
                  />
                </div>

                {/* Stage */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-300 block">
                    {language === 'ar' ? 'المرحلة الإنشائية' : 'Construction Stage'}
                  </label>
                  <input
                    type="text"
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    className="w-full bg-slate-950 text-white text-xs px-3 py-2 rounded-xl border border-slate-700 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shadow-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  
                  <span>{language === 'ar' ? 'حفظ المشروع وتفعيله الآن' : 'Save & Activate Project'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('projects')}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                >
                  {language === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

        {/* Footer */}
        <div className="p-3.5 bg-[#0a0f1d] border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-2">
            <SiteLogo variant="icon" theme="dark" size="xs" />
            <span className="font-semibold text-slate-300">
              {language === 'ar' ? 'مراقب الموقع الهندسي' : 'ENGINEERING SITE MONITOR'}
            </span>
          </div>
          <span>
            {language === 'ar' ? 'حفظ دائم في الذاكرة' : 'Persistent Storage Active'}
          </span>
        </div>
      </div>
    </div>
  );
};
