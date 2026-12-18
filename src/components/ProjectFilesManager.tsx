import React, { useState, useEffect } from 'react';
import { Edit3, FileText, MapPin, Plus, Trash2 } from 'lucide-react';
import { ProjectFile } from '../types';
import { safeTodayDateString } from '../utils/dateUtils';
import { SiteLogo } from './SiteLogo';
import { useI18n } from '../i18n';
import { DEMO_IMAGES } from '../data/demoAssets';

interface ProjectFilesManagerProps {
  isOpen: boolean;
  onClose: () => void;
  projects: ProjectFile[];
  activeProjectId: string;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (newProject: ProjectFile) => void;
  onUpdateProject?: (updatedProject: ProjectFile) => void;
  onDeleteProject?: (projectId: string) => void;
  onOpenRectificationLog: (projectId: string) => void;
  onOpenDailyReports?: (projectId: string) => void;
  onOpenProjectOnMap?: (project: ProjectFile) => void;
}

export const ProjectFilesManager: React.FC<ProjectFilesManagerProps> = ({
  isOpen,
  onClose,
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onOpenRectificationLog,
  onOpenDailyReports,
  onOpenProjectOnMap,
}) => {
  const { language, dir } = useI18n();
  const isAr = language === 'ar';

  const [selectedProjId, setSelectedProjId] = useState<string>(activeProjectId);
  const [formMode, setFormMode] = useState<'view' | 'create' | 'edit'>('view');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [formName, setFormName] = useState<string>('');
  const [formCode, setFormCode] = useState<string>('');
  const [formEntity, setFormEntity] = useState<string>('');
  const [formLocation, setFormLocation] = useState<string>('');
  const [formCity, setFormCity] = useState<string>('');
  const [formLat, setFormLat] = useState<number>(24.5532);
  const [formLng, setFormLng] = useState<number>(39.7051);
  const [formProgress, setFormProgress] = useState<number>(50);
  const [formContractor, setFormContractor] = useState<string>('');
  const [formConsultant, setFormConsultant] = useState<string>('');
  const [formInspector, setFormInspector] = useState<string>('');
  const [formPermit, setFormPermit] = useState<string>('');
  const [formStage, setFormStage] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setSelectedProjId(activeProjectId || projects[0]?.id || '');
      setFormMode('view');
      setConfirmDeleteId(null);
    }
  }, [isOpen, activeProjectId, projects]);

  if (!isOpen) return null;

  const currentProject = projects.find((p) => p.id === selectedProjId) || projects[0];

  const openCreateForm = () => {
    setFormName('');
    setFormCode('PRJ-' + Math.floor(1000 + Math.random() * 9000));
    setFormEntity(isAr ? 'الجهة المالكة للمشروع' : 'Project Owner / Client');
    setFormLocation(isAr ? 'المدينة المنورة - المملكة العربية السعودية' : 'Al Madinah, KSA');
    setFormCity(isAr ? 'المدينة المنورة' : 'Al Madinah');
    setFormLat(24.4672);
    setFormLng(39.6111);
    setFormProgress(25);
    setFormContractor('');
    setFormConsultant(isAr ? 'مكتب الذبياني للاستشارات الهندسية' : 'Al-Zubyani Consultancy');
    setFormInspector(isAr ? 'م. أحمد هليل الذبياني' : 'Eng. Ahmed Al-Zubyani');
    setFormPermit('BLD-2026-' + Math.floor(10000 + Math.random() * 90000));
    setFormStage(isAr ? 'استلام حديد تسليح وقوالب الأعمدة قبل الصب' : 'Rebar & Formwork Inspection');
    setFormMode('create');
  };

  const openEditForm = (proj: ProjectFile) => {
    setFormName(proj.name);
    setFormCode(proj.projectCode);
    setFormEntity(proj.companyOrEntity);
    setFormLocation(proj.location);
    setFormCity(proj.city || '');
    setFormLat(proj.latitude ?? 24.5532);
    setFormLng(proj.longitude ?? 39.7051);
    setFormProgress(proj.progressPercent ?? 50);
    setFormContractor(proj.contractor);
    setFormConsultant(proj.consultant);
    setFormInspector(proj.inspectorName);
    setFormPermit(proj.permitNumber);
    setFormStage(proj.stage);
    setFormMode('edit');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    if (formMode === 'create') {
      const newProject: ProjectFile = {
        id: 'proj-' + Date.now(),
        name: formName.trim(),
        projectCode: formCode.trim() || `PRJ-${Date.now().toString().slice(-4)}`,
        code: formCode.trim(),
        companyOrEntity: formEntity.trim(),
        owner: formEntity.trim(),
        location: formLocation.trim(),
        city: formCity.trim() || formLocation.trim(),
        latitude: Number(formLat) || 24.4672,
        longitude: Number(formLng) || 39.6111,
        progressPercent: Math.max(0, Math.min(100, Number(formProgress) || 0)),
        contractor: formContractor.trim(),
        consultant: formConsultant.trim(),
        inspectorName: formInspector.trim(),
        permitNumber: formPermit.trim(),
        stage: formStage.trim(),
        statusClassification: 'in_progress',
        complianceScore: 100,
        activeBlueprintUrl: DEMO_IMAGES.structuralBlueprint,
        activeBlueprintTitle: isAr ? 'لوحة إنشائية تنفيذية معتمدة' : 'Approved Structural Drawing',
        inspectionsCount: 0,
        openFindingsCount: 0,
        resolvedFindingsCount: 0,
        createdAt: safeTodayDateString(),
        lastUpdated: safeTodayDateString(),
        inspectionHistory: [],
        rectificationLog: [],
      };
      onCreateProject(newProject);
      setSelectedProjId(newProject.id);
      setFormMode('view');
    } else if (formMode === 'edit' && currentProject && onUpdateProject) {
      const updated: ProjectFile = {
        ...currentProject,
        name: formName.trim(),
        projectCode: formCode.trim() || currentProject.projectCode,
        code: formCode.trim() || currentProject.projectCode,
        companyOrEntity: formEntity.trim(),
        owner: formEntity.trim(),
        location: formLocation.trim(),
        city: formCity.trim() || currentProject.city,
        latitude: Number(formLat) || currentProject.latitude,
        longitude: Number(formLng) || currentProject.longitude,
        progressPercent: Math.max(0, Math.min(100, Number(formProgress) || 0)),
        contractor: formContractor.trim(),
        consultant: formConsultant.trim(),
        inspectorName: formInspector.trim(),
        permitNumber: formPermit.trim(),
        stage: formStage.trim(),
        lastUpdated: safeTodayDateString(),
      };
      onUpdateProject(updated);
      setFormMode('view');
    }
  };

  const getStatusBadge = (classification: ProjectFile['statusClassification'], score: number) => {
    if (classification === 'fully_compliant' || score >= 90) {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
          {isAr ? `مطابق ومعتمد (${score}%)` : `Compliant & Approved (${score}%)`}
        </span>
      );
    }
    if (classification === 'conditional' || (score >= 60 && score < 90)) {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
          {isAr ? `متوافق جزئياً (${score}%)` : `Conditional (${score}%)`}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
        {isAr ? `غير مطابق - إيقاف فوري (${score}%)` : `Non-Compliant (${score}%)`}
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div
        className="relative w-full max-w-6xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]"
        dir={dir}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white border-b border-slate-800">
          <div className="flex items-center gap-4">
            <div className="p-2 bg-slate-800 rounded-xl border border-slate-700">
              <SiteLogo size="md" variant="full" theme="dark" language={language} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold tracking-wide">
                  {isAr ? 'إدارة ملفات المشاريع الهندسية (CRUD)' : 'Engineering Project Dossiers Manager'}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  {projects.length} {isAr ? 'مشاريع مسجلة' : 'Projects'}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {isAr
                  ? 'إنشاء وتعديل وحذف ملفات المشاريع، ربط الإحداثيات GPS، الفحوصات، وسجلات NCR'
                  : 'Create, edit, and delete isolated project dossiers with GPS, inspections, and NCR logs'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="pm-btn-new-project"
              onClick={() => (formMode === 'create' ? setFormMode('view') : openCreateForm())}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {formMode === 'create'
                  ? isAr
                    ? 'إلغاء'
                    : 'Cancel'
                  : isAr
                  ? 'مشروع جديد'
                  : 'New Project'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
              title={isAr ? 'إغلاق' : 'Close'}
            >
              <span className="text-base leading-none font-bold">×</span>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-hidden">
          {/* Projects List */}
          <div
            className={`lg:col-span-4 ${
              isAr ? 'border-l' : 'border-r'
            } border-slate-200 bg-slate-50/70 p-4 space-y-3 overflow-y-auto max-h-[45vh] lg:max-h-none`}
          >
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1 px-1">
              <span>{isAr ? 'قائمة ملفات المشاريع' : 'Project Files List'}</span>
              <span>{isAr ? 'اختر مشروعاً للعرض أو التعديل' : 'Select project'}</span>
            </div>

            {projects.map((proj) => {
              const isSelected = proj.id === (currentProject?.id || selectedProjId);
              const isActive = proj.id === activeProjectId;
              return (
                <div
                  key={proj.id}
                  onClick={() => {
                    setSelectedProjId(proj.id);
                    setFormMode('view');
                    setConfirmDeleteId(null);
                  }}
                  className={`p-3.5 rounded-xl border transition cursor-pointer text-start ${
                    isSelected
                      ? 'bg-white border-emerald-500 shadow-md ring-2 ring-emerald-500/20'
                      : 'bg-white hover:bg-slate-100/90 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-mono font-bold text-slate-500">{proj.projectCode}</span>
                    {isActive && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white">
                        {isAr ? 'النشط حالياً' : 'Active'}
                      </span>
                    )}
                  </div>

                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                    {proj.name}
                  </h4>

                  <p className="text-[11px] text-slate-500 mt-1">{proj.city || proj.location}</p>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-700">
                      {isAr ? `الامتثال: ${proj.complianceScore}%` : `Compliance: ${proj.complianceScore}%`}
                    </span>
                    <span className="text-slate-500 font-medium">
                      {isAr ? `الإنجاز: ${proj.progressPercent ?? 0}%` : `Progress: ${proj.progressPercent ?? 0}%`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Pane */}
          <div className="lg:col-span-8 p-6 overflow-y-auto bg-white flex flex-col">
            {formMode !== 'view' ? (
              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div className="pb-3 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {formMode === 'create'
                        ? isAr
                          ? 'إنشاء ملف مشروع هندسي جديد'
                          : 'Create New Project Dossier'
                        : isAr
                        ? 'تعديل بيانات المشروع الهندسي'
                        : 'Edit Project Dossier'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {isAr
                        ? 'أدخل بيانات المشروع والإحداثيات الجغرافية ونسبة الإنجاز الحالية'
                        : 'Configure project metadata, contractor/consultant, GPS coordinates, and progress'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="font-bold text-slate-700">
                      {isAr ? 'اسم المشروع الكامل *' : 'Full Project Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      id="pm-input-name"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder={isAr ? 'مثال: مشروع تطوير البنية التحتية بالمدينة المنورة' : 'e.g., Urban Infrastructure Project'}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'كود المشروع' : 'Project Code'}</label>
                    <input
                      type="text"
                      value={formCode}
                      onChange={(e) => setFormCode(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'رقم الرخصة' : 'Permit No.'}</label>
                    <input
                      type="text"
                      value={formPermit}
                      onChange={(e) => setFormPermit(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'الجهة المالكة' : 'Client / Owner'}</label>
                    <input
                      type="text"
                      value={formEntity}
                      onChange={(e) => setFormEntity(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'المدينة' : 'City'}</label>
                    <input
                      type="text"
                      value={formCity}
                      onChange={(e) => setFormCity(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none text-xs"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'الموقع التفصيلي' : 'Site Address'}</label>
                    <input
                      type="text"
                      value={formLocation}
                      onChange={(e) => setFormLocation(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'المقاول الرئيسي' : 'Contractor'}</label>
                    <input
                      type="text"
                      value={formContractor}
                      onChange={(e) => setFormContractor(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'الاستشاري المشرف' : 'Consultant'}</label>
                    <input
                      type="text"
                      value={formConsultant}
                      onChange={(e) => setFormConsultant(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'خط العرض (Latitude)' : 'Latitude'}</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={formLat}
                      onChange={(e) => setFormLat(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none text-xs font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'خط الطول (Longitude)' : 'Longitude'}</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={formLng}
                      onChange={(e) => setFormLng(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none text-xs font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">
                      {isAr ? `نسبة الإنجاز التنفيذي (${formProgress}%)` : `Execution Progress (${formProgress}%)`}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={formProgress}
                      onChange={(e) => setFormProgress(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'المهندس المراقب' : 'Site Inspector'}</label>
                    <input
                      type="text"
                      value={formInspector}
                      onChange={(e) => setFormInspector(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none text-xs font-bold text-emerald-900 bg-emerald-50/40"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="font-bold text-slate-700">{isAr ? 'المرحلة الإنشائية الحالية' : 'Current Construction Stage'}</label>
                    <input
                      type="text"
                      value={formStage}
                      onChange={(e) => setFormStage(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none text-xs"
                    />
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setFormMode('view')}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    id="pm-btn-save-project"
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow cursor-pointer"
                  >
                    {formMode === 'create'
                      ? isAr
                        ? 'حفظ واعتماد المشروع الجديد'
                        : 'Save Project Dossier'
                      : isAr
                      ? 'حفظ التعديلات'
                      : 'Update Project'}
                  </button>
                </div>
              </form>
            ) : currentProject ? (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                  <div>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-xs font-mono font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded border border-slate-200">
                        {currentProject.projectCode}
                      </span>
                      {getStatusBadge(currentProject.statusClassification, currentProject.complianceScore)}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 leading-snug">
                      {currentProject.name}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onUpdateProject && (
                      <button
                        type="button"
                        id="pm-btn-edit-project"
                        onClick={() => openEditForm(currentProject)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تعديل' : 'Edit'}</span>
                      </button>
                    )}

                    {projects.length > 1 && onDeleteProject && (
                      confirmDeleteId === currentProject.id ? (
                        <div className="flex items-center gap-1 bg-rose-50 border border-rose-300 px-2 py-1 rounded-lg text-xs">
                          <button
                            type="button"
                            id="pm-btn-delete-confirm"
                            onClick={() => {
                              const fallbackProj = projects.find((p) => p.id !== currentProject.id);
                              onDeleteProject(currentProject.id);
                              setConfirmDeleteId(null);
                              if (fallbackProj) setSelectedProjId(fallbackProj.id);
                            }}
                            className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold cursor-pointer"
                          >
                            {isAr ? 'تأكيد الحذف' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-bold cursor-pointer"
                          >
                            {isAr ? 'إلغاء' : 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          id="pm-btn-delete-project"
                          onClick={() => setConfirmDeleteId(currentProject.id)}
                          className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{isAr ? 'حذف' : 'Delete'}</span>
                        </button>
                      )
                    )}

                    {currentProject.id !== activeProjectId && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProject(currentProject.id);
                          onClose();
                        }}
                        className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow cursor-pointer"
                      >
                        {isAr ? 'تعيين كمشروع نشط' : 'Set Active'}
                      </button>
                    )}
                  </div>
                </div>

                {/* KPI Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-500 block">{isAr ? 'نسبة المطابقة SBC:' : 'SBC Compliance:'}</span>
                    <strong className="text-lg font-black text-emerald-700 block mt-0.5">
                      {currentProject.complianceScore}%
                    </strong>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-500 block">{isAr ? 'الإنجاز التنفيذي:' : 'Progress:'}</span>
                    <strong className="text-lg font-black text-amber-700 block mt-0.5">
                      {currentProject.progressPercent ?? 0}%
                    </strong>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-500 block">{isAr ? 'الملاحظات المفتوحة:' : 'Open NCRs:'}</span>
                    <strong className="text-lg font-black text-rose-700 block mt-0.5">
                      {(currentProject.rectificationLog || []).filter(
                        (l) => l.status !== 'closed' && l.status !== 'approved'
                      ).length}
                    </strong>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-500 block">{isAr ? 'الفحوصات المسجلة:' : 'Inspections:'}</span>
                    <strong className="text-lg font-black text-slate-800 block mt-0.5">
                      {currentProject.inspectionsCount || 0}
                    </strong>
                  </div>
                </div>

                {/* Project Metadata Card */}
                <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-200 space-y-3 text-xs">
                  <h4 className="font-bold text-slate-900">
                    {isAr ? 'بيانات التعاقد والرخص والإحداثيات' : 'Contract, Licensing & GPS Coordinates'}
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <span className="text-slate-400 block">{isAr ? 'رقم الرخصة:' : 'Permit No.:'}</span>
                      <span className="font-bold text-slate-800 font-mono">{currentProject.permitNumber}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isAr ? 'الموقع والمدينة:' : 'Location & City:'}</span>
                      <span className="font-bold text-slate-800">
                        {[currentProject.city, currentProject.location].filter(Boolean).join(' — ')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isAr ? 'المقاول الرئيسي:' : 'Contractor:'}</span>
                      <span className="font-bold text-slate-800">{currentProject.contractor || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isAr ? 'الاستشاري المشرف:' : 'Consultant:'}</span>
                      <span className="font-bold text-slate-800">{currentProject.consultant || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isAr ? 'الإحداثيات الجغرافية:' : 'GPS Coordinates:'}</span>
                      <span className="font-bold text-slate-800 font-mono">
                        {currentProject.latitude?.toFixed(4) ?? '—'}°N, {currentProject.longitude?.toFixed(4) ?? '—'}°E
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{isAr ? 'المهندس المراقب:' : 'Inspector:'}</span>
                      <span className="font-bold text-emerald-800">{currentProject.inspectorName}</span>
                    </div>
                  </div>
                </div>

                {/* Active Blueprint */}
                {currentProject.activeBlueprintUrl && (
                  <div className="p-4 bg-white rounded-xl border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-900">
                        {isAr ? 'المخطط التنفيذي المرتبط بالمشروع' : 'Linked Execution Blueprint'}
                      </h4>
                      <span className="text-[11px] text-slate-400">{currentProject.activeBlueprintTitle}</span>
                    </div>
                    <div className="relative h-32 rounded-lg overflow-hidden border border-slate-300">
                      <img
                        src={currentProject.activeBlueprintUrl}
                        alt={isAr ? 'المخطط التنفيذي' : 'Execution Blueprint'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="pt-2 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProject(currentProject.id);
                      onClose();
                    }}
                    className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow cursor-pointer"
                  >
                    {isAr ? 'فتح الفاحص لهذا المشروع' : 'Open Inspector for Project'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenRectificationLog(currentProject.id)}
                    className="px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    {isAr
                      ? `سجل الملاحظات وNCR (${currentProject.rectificationLog?.length || 0})`
                      : `Obs & NCR Log (${currentProject.rectificationLog?.length || 0})`}
                  </button>

                  {onOpenDailyReports && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenDailyReports(currentProject.id);
                      }}
                      className="px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{isAr ? 'التقارير اليومية' : 'Daily Reports'}</span>
                    </button>
                  )}

                  {onOpenProjectOnMap && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenProjectOnMap(currentProject);
                      }}
                      className="px-4 py-2.5 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{isAr ? 'عرض على الخريطة' : 'View on Map'}</span>
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
