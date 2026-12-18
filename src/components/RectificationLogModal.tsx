import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Edit3,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  ProjectFile,
  RectificationFollowUpItem,
  RectificationStatus,
  SeverityLevel,
} from '../types';
import { SiteLogo } from './SiteLogo';
import { safeToLocaleDateString, safeFormatTime, getSafeNow } from '../utils/dateUtils';
import { useI18n } from '../i18n';
import { DEMO_IMAGES, DEMO_SITE_PHOTOS } from '../data/demoAssets';
import {
  getNcrStatusMeta,
  isNcrClosed,
  isNcrOverdue,
} from '../services/platformStore';
import { SBC_MASTER_CLAUSES } from '../data/sbcKnowledge';
import { exportObservationsNcrCsv, exportObservationsNcrXlsx } from '../utils/exportUtils';
import { buildGoogleMapsUrl, buildOsmUrl, latLngToUtmGridReference } from '../services/mapService';
import { SurveyHandoffModal } from './SurveyHandoffModal';

interface RectificationLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectName: string;
  projectCode?: string;
  projectId?: string;
  contractor: string;
  consultant: string;
  inspectorName: string;
  items: RectificationFollowUpItem[];
  projects?: ProjectFile[];
  scopeMode?: 'active' | 'all';
  onChangeScopeMode?: (mode: 'active' | 'all') => void;
  onUpdateItem: (updated: RectificationFollowUpItem) => void;
  onAddNewItem?: (item: RectificationFollowUpItem) => void;
  onDeleteItem?: (itemId: string, projectId?: string) => void;
  initialCreatePrefill?: Partial<RectificationFollowUpItem> | null;
  onClearCreatePrefill?: () => void;
}

const FIVE_STAGES: RectificationStatus[] = [
  'pending',
  'in_progress',
  'rectified',
  'verified',
  'closed',
];

export const RectificationLogModal: React.FC<RectificationLogModalProps> = ({
  isOpen,
  onClose,
  projectName,
  projectId,
  inspectorName,
  items,
  projects = [],
  scopeMode = 'active',
  onChangeScopeMode,
  onUpdateItem,
  onAddNewItem,
  onDeleteItem,
  initialCreatePrefill,
  onClearCreatePrefill,
}) => {
  const { language, dir } = useI18n();
  const isAr = language === 'ar';

  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterType, setFilterType] = useState<'all' | 'observation' | 'ncr'>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(items[0]?.id || null);
  const [sliderPosition, setSliderPosition] = useState<number>(50);
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [isEditingDetails, setIsEditingDetails] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isSurveyHandoffOpen, setIsSurveyHandoffOpen] = useState<boolean>(false);

  // Create form state
  const [newProjectId, setNewProjectId] = useState<string>(projectId || projects[0]?.id || '');
  const [newRecordType, setNewRecordType] = useState<'observation' | 'ncr'>('ncr');
  const [newTitle, setNewTitle] = useState<string>('');
  const [newSeverity, setNewSeverity] = useState<SeverityLevel>('medium');
  const [newClauseKey, setNewClauseKey] = useState<string>('SBC 304 — البند 20.6.1.3');
  const [newElementCat, setNewElementCat] = useState<string>(
    isAr ? 'عناصر خرسانية مسلحة' : 'Reinforced Concrete Element'
  );
  const [newLocation, setNewLocation] = useState<string>('');
  const [newResponsible, setNewResponsible] = useState<string>(
    isAr ? 'المقاول الرئيسي' : 'Main Contractor'
  );
  const [newDeadline, setNewDeadline] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });
  const [newActionMethod, setNewActionMethod] = useState<string>('');
  const [newBeforeImg, setNewBeforeImg] = useState<string>(DEMO_IMAGES.concreteHoneycomb);

  // Inline edit fields on selected item
  const [editDeadline, setEditDeadline] = useState<string>('');
  const [editResponsible, setEditResponsible] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');

  const afterFileInputRef = useRef<HTMLInputElement>(null);
  const beforeFileInputRef = useRef<HTMLInputElement>(null);

  const masterClauses = useMemo(() => Object.values(SBC_MASTER_CLAUSES), []);

  // Combined items depending on scopeMode
  const combinedItems = useMemo(() => {
    if (scopeMode === 'all' && projects.length > 0) {
      return projects.flatMap((p) =>
        (p.rectificationLog || []).map((log) => ({
          ...log,
          projectId: log.projectId || p.id,
          projectName: p.name,
        }))
      );
    }
    return items.map((log) => ({
      ...log,
      projectId: log.projectId || projectId,
      projectName,
    }));
  }, [scopeMode, projects, items, projectId, projectName]);

  useEffect(() => {
    if (isOpen && initialCreatePrefill) {
      setIsCreating(true);
      setNewProjectId(initialCreatePrefill.projectId || projectId || projects[0]?.id || '');
      setNewRecordType(initialCreatePrefill.recordType || 'ncr');
      setNewTitle(initialCreatePrefill.title || '');
      setNewSeverity(initialCreatePrefill.severity || 'medium');
      setNewClauseKey(initialCreatePrefill.sbcCodeReference || 'SBC 304 — البند 20.6.1.3');
      setNewElementCat(
        initialCreatePrefill.elementCategory ||
          (isAr ? 'عناصر خرسانية مسلحة' : 'Reinforced Concrete Element')
      );
      setNewLocation(initialCreatePrefill.locationDetails || '');
      setNewResponsible(
        initialCreatePrefill.responsibleParty ||
          (isAr ? 'المقاول الرئيسي' : 'Main Contractor')
      );
      setNewActionMethod(initialCreatePrefill.actionMethod || '');
      if (initialCreatePrefill.beforeImageUrl) {
        setNewBeforeImg(initialCreatePrefill.beforeImageUrl);
      }
      onClearCreatePrefill?.();
    }
  }, [isOpen, initialCreatePrefill, projectId, projects, isAr, onClearCreatePrefill]);

  useEffect(() => {
    if (isOpen && !selectedItemId && combinedItems.length > 0) {
      setSelectedItemId(combinedItems[0].id);
    }
  }, [isOpen, selectedItemId, combinedItems]);

  if (!isOpen) return null;

  const filteredItems = combinedItems.filter((item) => {
    const normalized = getNcrStatusMeta(item.status, language).normalizedStage;
    const statusMatch =
      filterStatus === 'all'
        ? true
        : filterStatus === 'overdue'
        ? isNcrOverdue(item)
        : normalized === filterStatus;
    const typeMatch =
      filterType === 'all'
        ? true
        : (item.recordType || 'observation') === filterType;
    return statusMatch && typeMatch;
  });

  const selectedItem =
    combinedItems.find((i) => i.id === selectedItemId) || filteredItems[0] || combinedItems[0];

  const totalCount = combinedItems.length;
  const pendingCount = combinedItems.filter(
    (i) => getNcrStatusMeta(i.status).normalizedStage === 'pending'
  ).length;
  const inProgressCount = combinedItems.filter(
    (i) => getNcrStatusMeta(i.status).normalizedStage === 'in_progress'
  ).length;
  const rectifiedOrVerifiedCount = combinedItems.filter((i) => {
    const s = getNcrStatusMeta(i.status).normalizedStage;
    return s === 'rectified' || s === 'verified';
  }).length;
  const closedCount = combinedItems.filter((i) => isNcrClosed(i.status)).length;
  const overdueCount = combinedItems.filter((i) => isNcrOverdue(i)).length;
  const resolutionRate = totalCount > 0 ? Math.round((closedCount / totalCount) * 100) : 100;

  const handleStatusChange = (newStatus: RectificationStatus) => {
    if (!selectedItem) return;
    const now = `${safeToLocaleDateString(getSafeNow(), language)} ${safeFormatTime(getSafeNow(), language)}`;
    const closedNow = isNcrClosed(newStatus);
    const updated: RectificationFollowUpItem = {
      ...selectedItem,
      status: newStatus,
      verifiedByInspector: inspectorName,
      verifiedAtDate: closedNow || newStatus === 'verified' ? now : selectedItem.verifiedAtDate,
      statusNotes: closedNow
        ? isAr
          ? `تم اعتماد إغلاق البند نظامياً بواسطة ${inspectorName} بعد التحقق الميداني.`
          : `Closed & verified formally by ${inspectorName} following field inspection.`
        : selectedItem.statusNotes,
    };
    onUpdateItem(updated);
  };

  const handleAfterImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedItem) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      if (typeof event.target?.result === 'string') {
        const updated: RectificationFollowUpItem = {
          ...selectedItem,
          afterImageUrl: event.target.result,
          status:
            selectedItem.status === 'pending' || selectedItem.status === 'in_progress'
              ? 'rectified'
              : selectedItem.status,
        };
        onUpdateItem(updated);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleBeforeUploadNew = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      if (typeof event.target?.result === 'string') {
        setNewBeforeImg(event.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !onAddNewItem) return;

    const matchedClause = masterClauses.find(
      (c) => newClauseKey.includes(c.clauseNumber) || newClauseKey.includes(c.code)
    );

    const created: RectificationFollowUpItem = {
      id: `${newRecordType}-${Date.now()}`,
      projectId: newProjectId || projectId || projects[0]?.id,
      findingId: `${newRecordType === 'ncr' ? 'NCR' : 'OBS'}-${String(totalCount + 1).padStart(2, '0')}`,
      recordType: newRecordType,
      title: newTitle.trim(),
      severity: newSeverity,
      sbcCodeReference: newClauseKey,
      clauseNumber: matchedClause?.clauseNumber || newClauseKey,
      fullClauseText: matchedClause
        ? isAr
          ? matchedClause.officialTextAr
          : matchedClause.officialTextEn
        : '',
      elementCategory: newElementCat.trim(),
      locationDetails: newLocation.trim() || (isAr ? 'موقع التنفيذ النشط' : 'Active Site Zone'),
      beforeImageUrl: newBeforeImg || DEMO_IMAGES.concreteHoneycomb,
      responsibleParty: newResponsible.trim() || (isAr ? 'المقاول الرئيسي' : 'Contractor'),
      timeframe: `${isAr ? 'حتى' : 'Due'} ${newDeadline}`,
      deadlineDate: newDeadline,
      priority: newSeverity === 'critical' ? 'urgent' : newSeverity === 'medium' ? 'high' : 'medium',
      actionMethod:
        newActionMethod.trim() ||
        matchedClause?.rectificationGuidance ||
        (isAr ? 'معالجة المخالفة وفق اشتراطات كود البناء السعودي SBC.' : 'Rectify per applicable SBC specifications.'),
      actionSteps: matchedClause?.commonViolations?.length
        ? [
            isAr ? 'معاينة وتحديد موضع الملاحظة ميدانياً' : 'Inspect marked defect zone on site',
            isAr ? 'تنفيذ الإصلاح وفق بند كود البناء السعودي' : 'Execute corrective work per SBC clause',
            isAr ? 'توثيق صورة ما بعد المعالجة للتحقق والإغلاق' : 'Upload after photo for verification & closure',
          ]
        : [],
      materialsRequired: [],
      status: 'pending',
      statusNotes: isAr ? 'مسجلة حديثاً ومفتوحة للمتابعة.' : 'Newly logged and open for action.',
      verifiedByInspector: inspectorName,
      createdAt: new Date().toISOString().split('T')[0],
    };

    onAddNewItem(created);
    setSelectedItemId(created.id);
    setIsCreating(false);
    setNewTitle('');
    setNewActionMethod('');
  };

  const openEditDetails = () => {
    if (!selectedItem) return;
    setEditDeadline(selectedItem.deadlineDate || '');
    setEditResponsible(selectedItem.responsibleParty || '');
    setEditNotes(selectedItem.statusNotes || selectedItem.rectificationNotes || '');
    setIsEditingDetails(true);
  };

  const saveEditDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    onUpdateItem({
      ...selectedItem,
      deadlineDate: editDeadline || selectedItem.deadlineDate,
      responsibleParty: editResponsible || selectedItem.responsibleParty,
      statusNotes: editNotes,
      rectificationNotes: editNotes,
    });
    setIsEditingDetails(false);
  };

  const getSeverityBadge = (sev: SeverityLevel) => {
    if (sev === 'critical') {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-black bg-red-600 text-white">
          {isAr ? 'حرج' : 'Critical'}
        </span>
      );
    }
    if (sev === 'medium') {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500 text-white">
          {isAr ? 'متوسط' : 'Medium'}
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-500 text-white">
        {isAr ? 'بسيط' : 'Minor'}
      </span>
    );
  };

  return (
    <div className="report-modal-wrapper fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-slate-950/85 backdrop-blur-sm overflow-y-auto print:p-0 print:bg-white">
      <div
        className="report-modal-card relative w-full max-w-7xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[93vh] print:max-h-none print:shadow-none print:border-none"
        dir={dir}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-slate-900 text-white border-b border-slate-800 print:hidden">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-slate-800 rounded-xl border border-slate-700">
              <SiteLogo size="md" variant="full" theme="dark" language={language} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold tracking-wide">
                  {isAr
                    ? 'سجل الملاحظات وتقارير عدم المطابقة (5 مراحل — NCR)'
                    : '5-Stage Observations & NCR Register (Before / After)'}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  SBC
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {scopeMode === 'all'
                  ? isAr
                    ? `عرض شامل لجميع المشاريع (${projects.length})`
                    : `All Projects Combined (${projects.length})`
                  : projectName}{' '}
                • <strong className="text-emerald-400">{inspectorName}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onChangeScopeMode && projects.length > 1 && (
              <div className="flex rounded-lg bg-slate-800 p-0.5 border border-slate-700 text-[11px]">
                <button
                  type="button"
                  onClick={() => onChangeScopeMode('active')}
                  className={`px-2.5 py-1 rounded-md font-bold cursor-pointer ${
                    scopeMode === 'active'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {isAr ? 'المشروع النشط' : 'Active Project'}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeScopeMode('all')}
                  className={`px-2.5 py-1 rounded-md font-bold cursor-pointer ${
                    scopeMode === 'all'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {isAr ? 'كل المشاريع' : 'All Projects'}
                </button>
              </div>
            )}

            {onAddNewItem && (
              <button
                type="button"
                id="ncr-btn-new-item"
                onClick={() => setIsCreating((prev) => !prev)}
                className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg text-xs font-black transition flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isCreating ? (isAr ? 'إلغاء' : 'Cancel') : isAr ? 'إضافة ملاحظة / NCR' : 'New Obs / NCR'}</span>
              </button>
            )}

            <button
              type="button"
              id="ncr-btn-export-xlsx"
              onClick={() => exportObservationsNcrXlsx(filteredItems, language)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-sky-300 rounded-lg text-xs font-bold border border-slate-700 flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>

            <button
              type="button"
              id="ncr-btn-export-csv"
              onClick={() => exportObservationsNcrCsv(filteredItems, language)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 rounded-lg text-xs font-bold border border-slate-700 flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              id="ncr-btn-print"
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-lg text-xs font-bold border border-slate-700 flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isAr ? 'طباعة A4' : 'Print A4'}</span>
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

        {/* Print Header */}
        <div className="hidden print:block p-4 border-b-2 border-slate-900">
          <h1 className="text-lg font-black text-slate-900">
            {isAr ? 'سجل الملاحظات وتقارير عدم المطابقة (NCR)' : 'Observations & NCR Register'} — {projectName}
          </h1>
          <p className="text-xs text-slate-600">{inspectorName}</p>
        </div>

        {/* Status KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 px-5 py-3 bg-slate-50 border-b border-slate-200 text-xs">
          <div className="bg-white p-2 rounded-xl border border-slate-200 flex items-center justify-between">
            <span className="text-slate-600 font-medium">{isAr ? 'الإجمالي:' : 'Total:'}</span>
            <span className="font-black text-slate-900">{totalCount}</span>
          </div>
          <div className="bg-white p-2 rounded-xl border border-rose-200 flex items-center justify-between">
            <span className="text-rose-700 font-medium">{isAr ? 'مفتوحة:' : 'Open:'}</span>
            <span className="font-black text-rose-700">{pendingCount}</span>
          </div>
          <div className="bg-white p-2 rounded-xl border border-amber-200 flex items-center justify-between">
            <span className="text-amber-700 font-medium">{isAr ? 'قيد المعالجة:' : 'In Progress:'}</span>
            <span className="font-black text-amber-700">{inProgressCount}</span>
          </div>
          <div className="bg-white p-2 rounded-xl border border-sky-200 flex items-center justify-between">
            <span className="text-sky-700 font-medium">{isAr ? 'معالجة/تحقق:' : 'Rect/Ver:'}</span>
            <span className="font-black text-sky-700">{rectifiedOrVerifiedCount}</span>
          </div>
          <div className="bg-white p-2 rounded-xl border border-rose-300 flex items-center justify-between">
            <span className="text-rose-800 font-bold">{isAr ? 'متأخرة:' : 'Overdue:'}</span>
            <span className="font-black text-rose-700">{overdueCount}</span>
          </div>
          <div className="bg-emerald-50 p-2 rounded-xl border border-emerald-300 flex items-center justify-between">
            <span className="text-emerald-900 font-bold">{isAr ? 'الإغلاق:' : 'Closure:'}</span>
            <span className="font-black text-emerald-700">
              {resolutionRate}% ({closedCount})
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-hidden">
          {/* Left Column: Filters + List */}
          <div
            className={`lg:col-span-4 ${
              isAr ? 'border-l' : 'border-r'
            } border-slate-200 flex flex-col bg-slate-50/50 overflow-y-auto max-h-[52vh] lg:max-h-none print:hidden`}
          >
            {/* Status Filter Chips */}
            <div className="p-2.5 border-b border-slate-200 bg-white space-y-2">
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {[
                  { id: 'all', label: isAr ? `الكل (${totalCount})` : `All (${totalCount})` },
                  { id: 'pending', label: isAr ? 'مفتوحة' : 'Open' },
                  { id: 'in_progress', label: isAr ? 'قيد المعالجة' : 'In Progress' },
                  { id: 'rectified', label: isAr ? 'تمت المعالجة' : 'Rectified' },
                  { id: 'verified', label: isAr ? 'تم التحقق' : 'Verified' },
                  { id: 'closed', label: isAr ? 'مغلقة' : 'Closed' },
                  { id: 'overdue', label: isAr ? `متأخرة (${overdueCount})` : `Overdue (${overdueCount})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterStatus(tab.id)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                      filterStatus === tab.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 text-[11px]">
                <span className="text-slate-500 font-bold">{isAr ? 'التصنيف:' : 'Type:'}</span>
                {(['all', 'ncr', 'observation'] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setFilterType(tp)}
                    className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                      filterType === tp
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tp === 'all'
                      ? isAr
                        ? 'الجميع'
                        : 'All'
                      : tp === 'ncr'
                      ? 'NCR'
                      : isAr
                      ? 'ملاحظة'
                      : 'Observation'}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 space-y-2.5 flex-1 overflow-y-auto">
              {filteredItems.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-xs">
                  {isAr ? 'لا توجد بنود مطابقة للتصفية.' : 'No items match this filter.'}
                </div>
              ) : (
                filteredItems.map((item) => {
                  const isSelected = item.id === selectedItem?.id && !isCreating;
                  const meta = getNcrStatusMeta(item.status, language);
                  const overdue = isNcrOverdue(item);
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setIsCreating(false);
                        setIsEditingDetails(false);
                        setSelectedItemId(item.id);
                      }}
                      className={`p-3 rounded-xl border transition cursor-pointer text-start ${
                        isSelected
                          ? 'bg-white border-emerald-500 shadow-md ring-2 ring-emerald-500/20'
                          : 'bg-white hover:bg-slate-100/80 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5 gap-1 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          {getSeverityBadge(item.severity)}
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-slate-100 text-slate-700 border border-slate-200">
                            {item.recordType === 'ncr' ? 'NCR' : isAr ? 'ملاحظة' : 'OBS'}
                          </span>
                          <span className="text-[11px] font-bold text-slate-500">{item.findingId}</span>
                        </div>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-black text-white"
                          style={{ backgroundColor: meta.barColor }}
                        >
                          {meta.label}
                        </span>
                      </div>

                      <h4 className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                        {item.title}
                      </h4>

                      {scopeMode === 'all' && item.projectName && (
                        <div className="text-[10px] text-slate-500 truncate mt-1">{item.projectName}</div>
                      )}

                      <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="truncate max-w-[140px] text-emerald-800 font-medium">
                          {item.clauseNumber || item.sbcCodeReference}
                        </span>
                        <span className={`flex items-center gap-1 ${overdue ? 'text-rose-600 font-black' : 'text-slate-400'}`}>
                          {overdue && <AlertTriangle className="w-3 h-3" />}
                          {item.deadlineDate || item.timeframe}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-8 print:col-span-12 p-5 sm:p-6 overflow-y-auto bg-white flex flex-col space-y-5">
            {isCreating && onAddNewItem ? (
              <form onSubmit={handleCreateSubmit} className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <h3 className="text-base font-black text-slate-900">
                    {isAr ? 'تسجيل ملاحظة ميدانية أو عدم مطابقة (NCR) جديدة' : 'Create New Observation / NCR'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  {projects.length > 0 && (
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-700 mb-1">
                        {isAr ? 'المشروع *' : 'Project *'}
                      </label>
                      <select
                        value={newProjectId}
                        onChange={(e) => setNewProjectId(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                      >
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {isAr ? 'نوع السجل *' : 'Record Type *'}
                    </label>
                    <select
                      value={newRecordType}
                      onChange={(e) => setNewRecordType(e.target.value as 'observation' | 'ncr')}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold"
                    >
                      <option value="ncr">{isAr ? 'تقرير عدم مطابقة (NCR)' : 'Non-Conformance Report (NCR)'}</option>
                      <option value="observation">{isAr ? 'ملاحظة ميدانية (Observation)' : 'Field Observation'}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">
                      {isAr ? 'عنوان الملاحظة / المخالفة *' : 'Observation / NCR Title *'}
                    </label>
                    <input
                      type="text"
                      required
                      id="ncr-create-title"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder={isAr ? 'صف المخالفة الهندسية وموضعها...' : 'Describe defect and structural element...'}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {isAr ? 'درجة الخطورة' : 'Severity'}
                    </label>
                    <select
                      value={newSeverity}
                      onChange={(e) => setNewSeverity(e.target.value as SeverityLevel)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    >
                      <option value="critical">{isAr ? 'حرج (إيقاف)' : 'Critical'}</option>
                      <option value="medium">{isAr ? 'متوسط' : 'Medium'}</option>
                      <option value="minor">{isAr ? 'بسيط' : 'Minor'}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {isAr ? 'بند كود البناء السعودي (SBC)' : 'SBC Clause Reference'}
                    </label>
                    <select
                      value={newClauseKey}
                      onChange={(e) => setNewClauseKey(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    >
                      {masterClauses.map((cl) => {
                        const val = `${cl.code} — ${cl.clauseNumber}`;
                        return (
                          <option key={val} value={val}>
                            {val} ({isAr ? cl.clauseTitleAr : cl.clauseTitleEn})
                          </option>
                        );
                      })}
                      <option value={newClauseKey}>{newClauseKey}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {isAr ? 'الموقع / العنصر الإنشائي' : 'Location / Element'}
                    </label>
                    <input
                      type="text"
                      value={newLocation}
                      onChange={(e) => setNewLocation(e.target.value)}
                      placeholder={isAr ? 'مثال: محور B-4 / الدور الأرضي' : 'e.g. Axis B-4 / Ground Floor'}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {isAr ? 'المسؤول عن المعالجة' : 'Assigned To'}
                    </label>
                    <input
                      type="text"
                      value={newResponsible}
                      onChange={(e) => setNewResponsible(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {isAr ? 'تاريخ الاستحقاق (Due Date)' : 'Due Date'}
                    </label>
                    <input
                      type="date"
                      value={newDeadline}
                      onChange={(e) => setNewDeadline(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>
                </div>

                <div className="text-xs space-y-2">
                  <label className="block font-bold text-slate-700">
                    {isAr ? 'صورة الحالة المبدئية (قبل المعالجة)' : 'Before Condition Photo'}
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="file"
                      ref={beforeFileInputRef}
                      accept="image/*"
                      onChange={handleBeforeUploadNew}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => beforeFileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 font-bold cursor-pointer"
                    >
                      {isAr ? 'رفع صورة من الجهاز' : 'Upload Photo'}
                    </button>
                    {DEMO_SITE_PHOTOS.slice(0, 3).map((dp) => (
                      <button
                        key={dp.id}
                        type="button"
                        onClick={() => setNewBeforeImg(dp.url)}
                        className={`px-2 py-1 rounded border text-[11px] font-bold cursor-pointer ${
                          newBeforeImg === dp.url
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                            : 'bg-white border-slate-300 text-slate-600'
                        }`}
                      >
                        {isAr ? dp.labelAr : dp.labelEn}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="text-xs">
                  <label className="block font-bold text-slate-700 mb-1">
                    {isAr ? 'خطة التصحيح الهندسية المقترحة' : 'Corrective Method Statement'}
                  </label>
                  <textarea
                    rows={2}
                    value={newActionMethod}
                    onChange={(e) => setNewActionMethod(e.target.value)}
                    placeholder={isAr ? 'اكتب الإجراء التصحيحي المطلوب...' : 'Specify required rectification steps...'}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <button
                  type="submit"
                  id="ncr-create-submit"
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow cursor-pointer"
                >
                  {isAr ? 'حفظ البند في سجل المتابعة وNCR' : 'Save Observation / NCR'}
                </button>
              </form>
            ) : selectedItem ? (
              <>
                {/* Item Header + Edit/Delete */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                  <div>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-xs font-mono font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded border border-slate-200">
                        {selectedItem.findingId}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[11px] font-black bg-amber-100 text-amber-900">
                        {selectedItem.recordType === 'ncr' ? 'NCR' : isAr ? 'ملاحظة' : 'Observation'}
                      </span>
                      {getSeverityBadge(selectedItem.severity)}
                      {isNcrOverdue(selectedItem) && (
                        <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-black">
                          {isAr ? 'متأخرة عن الموعد' : 'OVERDUE'}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                      {selectedItem.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 print:hidden">
                    <button
                      type="button"
                      onClick={openEditDetails}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تعديل' : 'Edit'}</span>
                    </button>

                    {onDeleteItem && (
                      confirmDeleteId === selectedItem.id ? (
                        <div className="flex items-center gap-1 bg-rose-50 border border-rose-300 px-2 py-1 rounded-lg text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteItem(selectedItem.id, selectedItem.projectId);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold cursor-pointer"
                          >
                            {isAr ? 'حذف' : 'Confirm'}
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
                          onClick={() => setConfirmDeleteId(selectedItem.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{isAr ? 'حذف' : 'Delete'}</span>
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* 5-Stage Workflow Control Bar */}
                <div className="space-y-2 print:hidden">
                  <div className="text-xs font-bold text-slate-700">
                    {isAr ? 'مراحل دورة حياة الملاحظة / NCR (5 مراحل):' : '5-Stage NCR Workflow Status:'}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {FIVE_STAGES.map((stage) => {
                      const meta = getNcrStatusMeta(stage, language);
                      const isCurrent =
                        getNcrStatusMeta(selectedItem.status, language).normalizedStage === stage;
                      return (
                        <button
                          key={stage}
                          type="button"
                          id={`ncr-stage-btn-${stage}`}
                          onClick={() => handleStatusChange(stage)}
                          className={`py-2 px-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                            isCurrent
                              ? 'text-white shadow-md'
                              : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                          style={
                            isCurrent
                              ? { backgroundColor: meta.barColor, borderColor: meta.barColor }
                              : undefined
                          }
                        >
                          {meta.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isEditingDetails && (
                  <form
                    onSubmit={saveEditDetails}
                    className="p-4 rounded-xl bg-amber-50 border border-amber-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs print:hidden"
                  >
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isAr ? 'المسؤول عن التنفيذ' : 'Assignee'}
                      </label>
                      <input
                        type="text"
                        value={editResponsible}
                        onChange={(e) => setEditResponsible(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isAr ? 'تاريخ الاستحقاق' : 'Due Date'}
                      </label>
                      <input
                        type="date"
                        value={editDeadline}
                        onChange={(e) => setEditDeadline(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isAr ? 'ملاحظات التحديث' : 'Status Notes'}
                      </label>
                      <input
                        type="text"
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div className="sm:col-span-3 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingDetails(false)}
                        className="px-3 py-1 rounded-lg bg-slate-200 text-slate-700 font-bold cursor-pointer"
                      >
                        {isAr ? 'إلغاء' : 'Cancel'}
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                      >
                        {isAr ? 'حفظ التعديلات' : 'Save'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Responsible Entity & Deadline Banner */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                  <div>
                    <span className="text-slate-500 block">{isAr ? 'المسؤول:' : 'Assigned To:'}</span>
                    <strong className="text-slate-900 font-bold block mt-0.5">
                      {selectedItem.responsibleParty}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">{isAr ? 'الموقع:' : 'Location:'}</span>
                    <strong className="text-slate-900 font-bold block mt-0.5">
                      {selectedItem.locationName || selectedItem.locationDetails || selectedItem.elementCategory}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">{isAr ? 'تاريخ الاستحقاق:' : 'Due Date:'}</span>
                    <strong
                      className={`font-bold block mt-0.5 ${
                        isNcrOverdue(selectedItem) ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {selectedItem.deadlineDate || selectedItem.timeframe}
                    </strong>
                  </div>
                </div>

                {/* Survey GPS & Grid Reference Bar + Handoff Trigger */}
                {(() => {
                  const matchedProj = projects.find((p) => p.id === selectedItem.projectId);
                  const effLat = selectedItem.latitude ?? matchedProj?.latitude ?? 24.4672;
                  const effLng = selectedItem.longitude ?? matchedProj?.longitude ?? 39.6111;
                  const effGrid =
                    selectedItem.gridReference || latLngToUtmGridReference(effLat, effLng);
                  return (
                    <div className="p-3 bg-sky-50/70 rounded-xl border border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-bold text-slate-800">
                          {isAr ? 'بيانات الموقع للمساحة (GPS / Grid Reference):' : 'Survey Coordinates (GPS / Grid):'}
                        </div>
                        <div className="font-mono text-[11px] text-slate-700" dir="ltr">
                          {effLat.toFixed(6)}, {effLng.toFixed(6)}
                          {selectedItem.gpsAccuracyMeters !== undefined
                            ? ` | +/- ${selectedItem.gpsAccuracyMeters.toFixed(1)}m`
                            : ''}
                          {' | '}
                          {effGrid}
                        </div>
                        {selectedItem.planPinInfo && (
                          <div className="text-[11px] font-bold text-indigo-800">
                            {isAr
                              ? `دبوس المخطط: (${selectedItem.planPinInfo.xPercent.toFixed(1)}%, ${selectedItem.planPinInfo.yPercent.toFixed(1)}%)`
                              : `Plan Pin: (${selectedItem.planPinInfo.xPercent.toFixed(1)}%, ${selectedItem.planPinInfo.yPercent.toFixed(1)}%)`}
                            {selectedItem.planPinInfo.elevationLevel
                              ? ` | ${selectedItem.planPinInfo.elevationLevel}`
                              : ''}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 print:hidden">
                        <a
                          href={buildOsmUrl(effLat, effLng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-sky-700 font-bold"
                        >
                          OSM
                        </a>
                        <a
                          href={buildGoogleMapsUrl(effLat, effLng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-emerald-700 font-bold"
                        >
                          Google Maps
                        </a>
                        <button
                          type="button"
                          id="ncr-btn-survey-handoff"
                          onClick={() => setIsSurveyHandoffOpen(true)}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black cursor-pointer"
                        >
                          {isAr ? 'تسليم مساحي' : 'Survey Handoff'}
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {/* SBC Clause Card */}
                <div className="p-4 bg-emerald-50/70 rounded-xl border border-emerald-200">
                  <div className="flex items-center justify-between mb-1.5">
                    <h5 className="text-xs font-bold text-emerald-950">
                      {selectedItem.sbcCodeReference}
                    </h5>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                      {isAr ? 'إلزامي وفق SBC' : 'Mandatory SBC'}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-900 leading-relaxed">
                    {selectedItem.fullClauseText || selectedItem.actionMethod}
                  </p>
                </div>

                {/* Interactive Before/After Visual Comparison */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="text-xs font-bold text-slate-800">
                      {isAr
                        ? 'المقارنة البصرية الميدانية (قبل المعالجة ⟷ بعد المعالجة)'
                        : 'Before ⟷ After Rectification Comparison'}
                    </h4>
                    <div className="flex items-center gap-2 print:hidden">
                      <input
                        type="file"
                        ref={afterFileInputRef}
                        onChange={handleAfterImageUpload}
                        accept="image/*"
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => afterFileInputRef.current?.click()}
                        className="px-2.5 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 cursor-pointer"
                      >
                        {isAr ? 'رفع صورة بعد المعالجة' : 'Upload After Photo'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateItem({
                            ...selectedItem,
                            afterImageUrl: DEMO_IMAGES.rectifiedConcrete,
                            status:
                              selectedItem.status === 'pending'
                                ? 'rectified'
                                : selectedItem.status,
                          })
                        }
                        className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg border border-emerald-300 cursor-pointer"
                      >
                        {isAr ? 'إرفاق صورة بعد (تجريبية)' : 'Attach Demo After Photo'}
                      </button>
                    </div>
                  </div>

                  <div
                    className="relative h-60 sm:h-72 w-full rounded-xl overflow-hidden border border-slate-300 bg-slate-900 select-none shadow-inner"
                    dir="ltr"
                  >
                    <img
                      src={selectedItem.afterImageUrl || selectedItem.beforeImageUrl}
                      alt={isAr ? 'بعد التصحيح' : 'After Rectification'}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div className="absolute top-3 left-3 bg-emerald-700/90 text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow z-10">
                      {selectedItem.afterImageUrl
                        ? isAr
                          ? 'بعد المعالجة والتصحيح'
                          : 'After Rectification'
                        : isAr
                        ? 'بانتظار صورة ما بعد المعالجة'
                        : 'Pending After Photo'}
                    </div>

                    <div
                      className="absolute inset-y-0 right-0 overflow-hidden"
                      style={{ width: `${100 - sliderPosition}%` }}
                    >
                      <img
                        src={selectedItem.beforeImageUrl}
                        alt={isAr ? 'قبل التصحيح' : 'Before Rectification'}
                        className="absolute inset-0 h-full object-cover max-w-none"
                        style={{ width: '100%', right: 0 }}
                      />
                      <div className="absolute top-3 right-3 bg-rose-700/90 text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow z-10">
                        {isAr ? 'قبل التصحيح' : 'Before'}
                      </div>
                    </div>

                    <div
                      className="absolute inset-y-0 w-1 bg-white shadow-[0_0_10px_rgba(0,0,0,0.5)] cursor-ew-resize z-20"
                      style={{ right: `${100 - sliderPosition}%` }}
                    />

                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={sliderPosition}
                      onChange={(e) => setSliderPosition(Number(e.target.value))}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-30"
                    />
                  </div>
                </div>

                {/* Action Method & Certification */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                  <h5 className="text-xs font-bold text-slate-800">
                    {isAr ? 'خطة التصحيح الهندسية والملاحظات:' : 'Corrective Plan & Notes:'}
                  </h5>
                  <p className="text-xs text-slate-700 leading-relaxed">{selectedItem.actionMethod}</p>
                  {selectedItem.statusNotes && (
                    <p className="text-xs text-emerald-800 font-semibold pt-1">
                      {selectedItem.statusNotes}
                    </p>
                  )}
                </div>

                <div className="p-4 bg-slate-900 text-white rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] text-slate-400">
                      {isAr ? 'اعتماد المهندس المراقب:' : 'Supervising Engineer:'}
                    </div>
                    <div className="text-sm font-bold">{selectedItem.verifiedByInspector || inspectorName}</div>
                    {selectedItem.verifiedAtDate && (
                      <div className="text-[11px] text-slate-400">{selectedItem.verifiedAtDate}</div>
                    )}
                  </div>

                  {isNcrClosed(selectedItem.status) ? (
                    <div className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-bold text-xs">
                      {isAr ? 'مغلقة ومستوفاة لكود SBC' : 'Closed & SBC Compliant'}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStatusChange('closed')}
                      className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-lg cursor-pointer print:hidden"
                    >
                      {isAr ? 'تحقق وإغلاق نهائي (Closed)' : 'Verify & Close Finding'}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="p-12 text-center text-slate-400 text-sm">
                {isAr
                  ? 'اختر بنداً من القائمة أو أضف ملاحظة / NCR جديدة.'
                  : 'Select an item or create a new Observation / NCR.'}
              </div>
            )}
          </div>
        </div>
      </div>

      {selectedItem && (() => {
        const matchedProj = projects.find((p) => p.id === selectedItem.projectId);
        const effLat = selectedItem.latitude ?? matchedProj?.latitude ?? 24.4672;
        const effLng = selectedItem.longitude ?? matchedProj?.longitude ?? 39.6111;
        return (
          <SurveyHandoffModal
            isOpen={isSurveyHandoffOpen}
            onClose={() => setIsSurveyHandoffOpen(false)}
            payload={{
              id: selectedItem.findingId || selectedItem.id,
              recordType: 'ncr',
              title: selectedItem.title,
              projectName: selectedItem.projectName || matchedProj?.name || projectName,
              elementCategory: selectedItem.elementCategory,
              severity: selectedItem.severity,
              sbcReference: selectedItem.sbcCodeReference,
              locationName:
                selectedItem.locationName ||
                selectedItem.locationDetails ||
                matchedProj?.location ||
                projectName,
              latitude: effLat,
              longitude: effLng,
              gpsAccuracyMeters: selectedItem.gpsAccuracyMeters,
              gridReference:
                selectedItem.gridReference || latLngToUtmGridReference(effLat, effLng),
              capturedAt: selectedItem.capturedAt || selectedItem.createdAt,
              elevationLevel: selectedItem.planPinInfo?.elevationLevel,
              planPinSummary: selectedItem.planPinInfo
                ? `X:${selectedItem.planPinInfo.xPercent.toFixed(1)}% Y:${selectedItem.planPinInfo.yPercent.toFixed(1)}% (${selectedItem.planPinInfo.layerId || 'structural'})`
                : undefined,
              correctiveAction: selectedItem.actionMethod,
              beforeImageUrl: selectedItem.beforeImageUrl,
              afterImageUrl: selectedItem.afterImageUrl,
            }}
          />
        );
      })()}
    </div>
  );
};
