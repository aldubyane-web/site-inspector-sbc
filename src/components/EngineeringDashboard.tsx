import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  FolderKanban,
  MapPin,
  Printer,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { DailySiteReport, ProjectFile, SavedInspectionRecord } from '../types';
import { getNcrStatusMeta, isNcrClosed, isNcrOverdue } from '../services/platformStore';
import { exportDashboardCsv } from '../utils/exportUtils';

interface EngineeringDashboardProps {
  projects: ProjectFile[];
  activeProjectId: string;
  historyRecords: SavedInspectionRecord[];
  dailyReports: DailySiteReport[];
  onSelectProject: (projectId: string) => void;
  onStartInspection: () => void;
  onOpenInspectionRecord: (rec: SavedInspectionRecord) => void;
  onOpenProjectsManager: () => void;
  onOpenNcrLog: (filterAll?: boolean) => void;
  onOpenDailyReports: () => void;
  onOpenMap: () => void;
  onResetDemoData: () => Promise<void> | void;
}

export const EngineeringDashboard: React.FC<EngineeringDashboardProps> = ({
  projects,
  activeProjectId,
  historyRecords,
  dailyReports,
  onSelectProject,
  onStartInspection,
  onOpenInspectionRecord,
  onOpenProjectsManager,
  onOpenNcrLog,
  onOpenDailyReports,
  onOpenMap,
  onResetDemoData,
}) => {
  const { language, dir } = useI18n();
  const isAr = language === 'ar';
  const [confirmReset, setConfirmReset] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetToast, setResetToast] = useState<string | null>(null);
  const [isPrintSheetOpen, setIsPrintSheetOpen] = useState(false);

  const metrics = useMemo(() => {
    const allLogs = projects.flatMap((p) =>
      (p.rectificationLog || []).map((item) => ({ ...item, projectName: p.name }))
    );
    const totalNcrs = allLogs.length;
    const closedCount = allLogs.filter((l) => isNcrClosed(l.status)).length;
    const openCount = totalNcrs - closedCount;
    const overdueList = allLogs.filter((l) => isNcrOverdue(l));
    const criticalOpenCount = allLogs.filter(
      (l) => !isNcrClosed(l.status) && l.severity === 'critical'
    ).length;
    const closureRate = totalNcrs > 0 ? Math.round((closedCount / totalNcrs) * 100) : 100;
    const avgCompliance =
      projects.length > 0
        ? Math.round(projects.reduce((acc, p) => acc + (p.complianceScore || 0), 0) / projects.length)
        : 0;

    const totalInspections = Math.max(
      historyRecords.length,
      projects.reduce((acc, p) => acc + (p.inspectionsCount || 0), 0)
    );

    const stageCounts = {
      pending: allLogs.filter((l) => getNcrStatusMeta(l.status).normalizedStage === 'pending').length,
      in_progress: allLogs.filter((l) => getNcrStatusMeta(l.status).normalizedStage === 'in_progress').length,
      rectified: allLogs.filter((l) => getNcrStatusMeta(l.status).normalizedStage === 'rectified').length,
      verified: allLogs.filter((l) => getNcrStatusMeta(l.status).normalizedStage === 'verified').length,
      closed: allLogs.filter((l) => getNcrStatusMeta(l.status).normalizedStage === 'closed').length,
    };

    const upcomingAndOverdue = allLogs
      .filter((l) => !isNcrClosed(l.status))
      .sort((a, b) => {
        const aOver = isNcrOverdue(a) ? 0 : 1;
        const bOver = isNcrOverdue(b) ? 0 : 1;
        if (aOver !== bOver) return aOver - bOver;
        return (a.deadlineDate || '9999-12-31').localeCompare(b.deadlineDate || '9999-12-31');
      })
      .slice(0, 5);

    return {
      totalProjects: projects.length,
      totalInspections,
      openCount,
      criticalOrOverdue: Math.max(overdueList.length, criticalOpenCount + overdueList.length),
      overdueCount: overdueList.length,
      criticalOpenCount,
      closureRate,
      avgCompliance,
      stageCounts,
      totalNcrs,
      upcomingAndOverdue,
    };
  }, [projects, historyRecords]);

  const handleConfirmReset = async () => {
    setIsResetting(true);
    try {
      await onResetDemoData();
      setResetToast(
        isAr
          ? 'تمت استعادة البيانات التجريبية الافتراضية بنجاح'
          : 'Default demo data restored successfully'
      );
      setTimeout(() => setResetToast(null), 3500);
    } finally {
      setIsResetting(false);
      setConfirmReset(false);
    }
  };

  const handlePrintDashboard = () => {
    setIsPrintSheetOpen(true);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const stageBars = [
    { key: 'pending', count: metrics.stageCounts.pending, color: '#f43f5e', label: isAr ? 'مفتوحة' : 'Open' },
    { key: 'in_progress', count: metrics.stageCounts.in_progress, color: '#f59e0b', label: isAr ? 'قيد المعالجة' : 'In Progress' },
    { key: 'rectified', count: metrics.stageCounts.rectified, color: '#38bdf8', label: isAr ? 'تمت المعالجة' : 'Rectified' },
    { key: 'verified', count: metrics.stageCounts.verified, color: '#818cf8', label: isAr ? 'تم التحقق' : 'Verified' },
    { key: 'closed', count: metrics.stageCounts.closed, color: '#10b981', label: isAr ? 'مغلقة' : 'Closed' },
  ];

  return (
    <section
      id="engineering-operations-dashboard"
      dir={dir}
      className="bg-[#0b1222] border border-slate-800/90 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-5 app-background-view"
    >
      {/* Dashboard Top Header & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-black text-white font-serif flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-amber-400 shrink-0" />
              <span>{isAr ? 'لوحة القيادة والمتابعة الهندسية الميدانية' : 'Field Engineering Operations Dashboard'}</span>
            </h2>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/35">
              SBC
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {isAr
              ? 'مؤشرات الأداء اللحظية للمشاريع والفحوصات وملاحظات عدم المطابقة (NCR) والتقارير اليومية'
              : 'Live telemetry across projects, field inspections, 5-stage NCR tracking, and daily site reports'}
          </p>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            id="dash-btn-export-csv"
            onClick={() => exportDashboardCsv(projects, historyRecords, dailyReports, language)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-emerald-300 text-xs font-bold transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
          </button>

          <button
            type="button"
            id="dash-btn-print-summary"
            onClick={handlePrintDashboard}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 text-xs font-bold transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isAr ? 'طباعة الملخص A4' : 'Print Summary'}</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              id="dash-btn-reset-demo"
              onClick={() => setConfirmReset(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-950/50 hover:bg-rose-900/70 border border-rose-500/40 text-rose-200 text-xs font-bold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAr ? 'إعادة تعيين البيانات التجريبية' : 'Reset Demo Data'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-rose-950/80 border border-rose-500/60">
              <span className="text-[11px] font-bold text-rose-200 px-1.5">
                {isAr ? 'تأكيد الاستعادة؟' : 'Confirm reset?'}
              </span>
              <button
                type="button"
                id="dash-btn-reset-confirm"
                disabled={isResetting}
                onClick={() => void handleConfirmReset()}
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black cursor-pointer"
              >
                {isAr ? 'نعم' : 'Yes'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          )}
        </div>
      </div>

      {resetToast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-950/70 border border-emerald-500/50 text-emerald-200 text-xs font-bold">
          {resetToast}
        </div>
      )}

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={onOpenProjectsManager}
          className="text-start p-3.5 rounded-2xl bg-[#070b14] border border-slate-800 hover:border-amber-500/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-bold">
            <span>{isAr ? 'المشاريع النشطة' : 'Active Projects'}</span>
            <Building2 className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-white mt-1.5 tabular-nums">{metrics.totalProjects}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {isAr ? 'اضغط لإدارة المشاريع' : 'Manage projects'}
          </div>
        </button>

        <button
          type="button"
          onClick={onStartInspection}
          className="text-start p-3.5 rounded-2xl bg-[#070b14] border border-slate-800 hover:border-sky-500/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-bold">
            <span>{isAr ? 'الفحوصات الميدانية' : 'Field Inspections'}</span>
            <Activity className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-black text-white mt-1.5 tabular-nums">{metrics.totalInspections}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {isAr ? 'بدء فحص ميداني جديد' : 'Start new inspection'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenNcrLog(true)}
          className="text-start p-3.5 rounded-2xl bg-[#070b14] border border-slate-800 hover:border-amber-500/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-bold">
            <span>{isAr ? 'ملاحظات مفتوحة' : 'Open Obs / NCRs'}</span>
            <ClipboardList className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-300 mt-1.5 tabular-nums">{metrics.openCount}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {isAr ? `من أصل ${metrics.totalNcrs} بنداً` : `Of ${metrics.totalNcrs} total items`}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenNcrLog(true)}
          className="text-start p-3.5 rounded-2xl bg-[#070b14] border border-rose-500/30 hover:border-rose-400 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-rose-300 text-[11px] font-bold">
            <span>{isAr ? 'حرجة / متأخرة' : 'Critical / Overdue'}</span>
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-black text-rose-400 mt-1.5 tabular-nums">
            {metrics.criticalOpenCount} / {metrics.overdueCount}
          </div>
          <div className="text-[10px] text-rose-300/70 mt-0.5">
            {isAr ? 'متابعة إغلاق عاجلة' : 'Urgent attention'}
          </div>
        </button>

        <div className="p-3.5 rounded-2xl bg-[#070b14] border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-bold">
            <span>{isAr ? 'نسبة الإغلاق' : 'Closure Rate'}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400 mt-1.5 tabular-nums">{metrics.closureRate}%</div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {isAr ? `${metrics.stageCounts.closed} مغلقة نهائياً` : `${metrics.stageCounts.closed} closed`}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#070b14] border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-bold">
            <span>{isAr ? 'متوسط الامتثال SBC' : 'Avg SBC Compliance'}</span>
            <ShieldCheck className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-300 mt-1.5 tabular-nums">{metrics.avgCompliance}%</div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {isAr ? `${dailyReports.length} تقارير يومية` : `${dailyReports.length} daily reports`}
          </div>
        </div>
      </div>

      {/* Quick Operations Bar */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          id="dash-qa-projects"
          onClick={onOpenProjectsManager}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-black transition-colors cursor-pointer"
        >
          <FolderKanban className="w-4 h-4" />
          <span>{isAr ? 'ملفات المشاريع (CRUD)' : 'Projects Manager'}</span>
        </button>

        <button
          type="button"
          id="dash-qa-ncr"
          onClick={() => onOpenNcrLog(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 text-xs font-black transition-colors cursor-pointer"
        >
          <ClipboardList className="w-4 h-4" />
          <span>{isAr ? 'سجل الملاحظات وNCR (5 مراحل)' : '5-Stage Obs & NCR Log'}</span>
        </button>

        <button
          type="button"
          id="dash-qa-daily-reports"
          onClick={onOpenDailyReports}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-black transition-colors cursor-pointer"
        >
          <FileText className="w-4 h-4" />
          <span>{isAr ? 'التقارير اليومية للمواقع' : 'Daily Site Reports'}</span>
        </button>

        <button
          type="button"
          id="dash-qa-map"
          onClick={onOpenMap}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-xs font-black transition-colors cursor-pointer"
        >
          <MapPin className="w-4 h-4" />
          <span>{isAr ? 'خريطة المشاريع التفاعلية' : 'Interactive Projects Map'}</span>
        </button>
      </div>

      {/* Analytics Row: Compliance SVG Chart + 5-Stage NCR Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Compliance by Project Chart */}
        <div className="lg:col-span-7 p-4 rounded-2xl bg-[#070b14] border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-black text-amber-300">
              {isAr ? 'نسبة الامتثال لكود SBC حسب المشروع' : 'SBC Compliance % by Project'}
            </h3>
            <span className="text-[11px] text-slate-400">
              {isAr ? 'انقر لاختيار المشروع النشط' : 'Click project to focus'}
            </span>
          </div>

          <div className="space-y-2.5">
            {projects.map((proj) => {
              const isSelected = proj.id === activeProjectId;
              const score = Math.max(0, Math.min(100, proj.complianceScore || 0));
              const barColor = score >= 85 ? '#10b981' : score >= 65 ? '#e5b842' : '#f43f5e';
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => onSelectProject(proj.id)}
                  className={`w-full text-start p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900/90 border-amber-500/60'
                      : 'bg-slate-900/40 border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                    <span className="font-bold text-slate-200 truncate">
                      {proj.name}
                    </span>
                    <span className="font-black tabular-nums shrink-0" style={{ color: barColor }}>
                      {score}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${score}%`, backgroundColor: barColor }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                    <span>{proj.city || proj.location}</span>
                    <span>
                      {isAr ? `الإنجاز التنفيذي: ${proj.progressPercent ?? 0}%` : `Progress: ${proj.progressPercent ?? 0}%`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 5-Stage NCR SVG Breakdown */}
        <div className="lg:col-span-5 p-4 rounded-2xl bg-[#070b14] border border-slate-800 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-black text-sky-300">
              {isAr ? 'توزيع الملاحظات وNCR (5 مراحل)' : '5-Stage NCR Lifecycle Breakdown'}
            </h3>
            <span className="text-[11px] font-bold text-slate-400 tabular-nums">
              {metrics.totalNcrs} {isAr ? 'بند' : 'items'}
            </span>
          </div>

          <div className="space-y-2.5">
            {stageBars.map((stage) => {
              const pct = metrics.totalNcrs > 0 ? Math.round((stage.count / metrics.totalNcrs) * 100) : 0;
              return (
                <div key={stage.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-300">{stage.label}</span>
                    <span className="font-black text-slate-200 tabular-nums">
                      {stage.count} ({pct}%)
                    </span>
                  </div>
                  <svg className="w-full h-2.5 rounded-full overflow-hidden" viewBox="0 0 100 10" preserveAspectRatio="none">
                    <rect x="0" y="0" width="100" height="10" rx="5" fill="#1e293b" />
                    <rect x="0" y="0" width={pct} height="10" rx="5" fill={stage.color} />
                  </svg>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onOpenNcrLog(true)}
            className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-black text-amber-300 cursor-pointer"
          >
            {isAr ? 'عرض كافة الملاحظات وNCR وإدارتها' : 'Open Full Obs & NCR Register'}
          </button>
        </div>
      </div>

      {/* Bottom Row: Latest Inspections + Upcoming / Overdue Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Latest Inspections */}
        <div className="p-4 rounded-2xl bg-[#070b14] border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-black text-white">
              {isAr ? 'أحدث الفحوصات الميدانية' : 'Latest Field Inspections'}
            </h3>
            <span className="text-[11px] text-slate-400">
              {isAr ? 'اضغط لفتح التقرير الكامل' : 'Click to inspect record'}
            </span>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {historyRecords.slice(0, 5).map((rec) => (
              <button
                key={rec.id}
                type="button"
                onClick={() => onOpenInspectionRecord(rec)}
                className="w-full text-start p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800 hover:border-amber-500/40 flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-100 truncate">{rec.title}</div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {rec.projectName} — {rec.dateFormatted || rec.timestamp.split('T')[0]}
                  </div>
                </div>
                <span
                  className={`px-2 py-1 rounded-lg text-xs font-black tabular-nums shrink-0 border ${
                    rec.complianceScore >= 85
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      : rec.complianceScore >= 65
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                      : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                  }`}
                >
                  {rec.complianceScore}%
                </span>
              </button>
            ))}
            {historyRecords.length === 0 && (
              <div className="p-4 text-center text-xs text-slate-500">
                {isAr ? 'لا توجد فحوصات مسجلة بعد.' : 'No field inspections recorded yet.'}
              </div>
            )}
          </div>
        </div>

        {/* Upcoming & Overdue Deadlines */}
        <div className="p-4 rounded-2xl bg-[#070b14] border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-black text-rose-300 flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4" />
              <span>{isAr ? 'مواعيد الاستحقاق والمتابعة الحرجة' : 'Upcoming & Overdue NCR Deadlines'}</span>
            </h3>
            <span className="text-[11px] text-slate-400">
              {metrics.overdueCount > 0
                ? isAr
                  ? `${metrics.overdueCount} متأخرة`
                  : `${metrics.overdueCount} overdue`
                : isAr
                ? 'لا يوجد تأخير'
                : 'On schedule'}
            </span>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {metrics.upcomingAndOverdue.map((item) => {
              const overdue = isNcrOverdue(item);
              const meta = getNcrStatusMeta(item.status, language);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenNcrLog(true)}
                  className="w-full text-start p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-800 hover:border-rose-500/40 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-slate-100 truncate">{item.title}</span>
                      {overdue && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-600/90 text-white text-[10px] font-black shrink-0">
                          {isAr ? 'متأخرة' : 'OVERDUE'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {item.projectName} — {isAr ? 'الاستحقاق:' : 'Due:'} {item.deadlineDate || item.timeframe}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black border shrink-0 ${meta.badgeClass}`}>
                    {meta.label}
                  </span>
                </button>
              );
            })}
            {metrics.upcomingAndOverdue.length === 0 && (
              <div className="p-4 text-center text-xs text-emerald-400 font-bold">
                {isAr ? 'جميع الملاحظات وتقارير عدم المطابقة مغلقة.' : 'All observations and NCRs are closed.'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Clean A4 Printable Summary Sheet (only shown when printing dashboard) */}
      {isPrintSheetOpen && (
        <div
          className="report-modal-wrapper fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto print:block"
          onClick={() => setIsPrintSheetOpen(false)}
        >
          <div
            className="report-modal-card w-full max-w-4xl bg-white text-slate-900 rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3">
              <div>
                <h2 className="text-xl font-black font-serif text-slate-900">
                  {isAr ? 'ملخص لوحة المتابعة الهندسية — كود البناء السعودي SBC' : 'Engineering Dashboard Executive Summary — SBC'}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  {new Date().toLocaleDateString(isAr ? 'ar-SA' : 'en-US')}
                </p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-black cursor-pointer"
                >
                  {isAr ? 'طباعة / حفظ PDF' : 'Print / Save PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrintSheetOpen(false)}
                  className="px-3 py-2 rounded-xl bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  {isAr ? 'إغلاق' : 'Close'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
              <div className="p-2.5 border border-slate-300 rounded-lg">
                <div className="text-[11px] text-slate-600">{isAr ? 'المشاريع' : 'Projects'}</div>
                <div className="text-lg font-black">{metrics.totalProjects}</div>
              </div>
              <div className="p-2.5 border border-slate-300 rounded-lg">
                <div className="text-[11px] text-slate-600">{isAr ? 'الفحوصات' : 'Inspections'}</div>
                <div className="text-lg font-black">{metrics.totalInspections}</div>
              </div>
              <div className="p-2.5 border border-slate-300 rounded-lg">
                <div className="text-[11px] text-slate-600">{isAr ? 'مفتوحة' : 'Open'}</div>
                <div className="text-lg font-black">{metrics.openCount}</div>
              </div>
              <div className="p-2.5 border border-slate-300 rounded-lg">
                <div className="text-[11px] text-slate-600">{isAr ? 'متأخرة' : 'Overdue'}</div>
                <div className="text-lg font-black text-rose-700">{metrics.overdueCount}</div>
              </div>
              <div className="p-2.5 border border-slate-300 rounded-lg">
                <div className="text-[11px] text-slate-600">{isAr ? 'الإغلاق' : 'Closure'}</div>
                <div className="text-lg font-black text-emerald-700">{metrics.closureRate}%</div>
              </div>
              <div className="p-2.5 border border-slate-300 rounded-lg">
                <div className="text-[11px] text-slate-600">{isAr ? 'الامتثال' : 'Compliance'}</div>
                <div className="text-lg font-black">{metrics.avgCompliance}%</div>
              </div>
            </div>

            <table className="w-full text-xs border border-slate-300">
              <thead className="bg-slate-100">
                <tr>
                  <th className="p-2 border border-slate-300 text-start">{isAr ? 'المشروع' : 'Project'}</th>
                  <th className="p-2 border border-slate-300">{isAr ? 'المدينة' : 'City'}</th>
                  <th className="p-2 border border-slate-300">{isAr ? 'الإنجاز' : 'Progress'}</th>
                  <th className="p-2 border border-slate-300">{isAr ? 'الامتثال' : 'Compliance'}</th>
                  <th className="p-2 border border-slate-300">{isAr ? 'مفتوحة' : 'Open NCRs'}</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((p) => {
                  const openCnt = (p.rectificationLog || []).filter((l) => !isNcrClosed(l.status)).length;
                  return (
                    <tr key={p.id}>
                      <td className="p-2 border border-slate-300 font-bold">{p.name}</td>
                      <td className="p-2 border border-slate-300 text-center">{p.city || p.location}</td>
                      <td className="p-2 border border-slate-300 text-center">{p.progressPercent ?? 0}%</td>
                      <td className="p-2 border border-slate-300 text-center font-bold">{p.complianceScore}%</td>
                      <td className="p-2 border border-slate-300 text-center">{openCnt}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="text-[11px] text-slate-500 border-t border-slate-300 pt-2 text-center">
              تطوير أحمد الذبياني — المدينة المنورة، المملكة العربية السعودية | Ahmed@alzubyani.com | alzubyani.com
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
