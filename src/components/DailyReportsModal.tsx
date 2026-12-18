import React, { useMemo, useState } from 'react';
import {
  CloudSun,
  Download,
  FileText,
  Plus,
  Printer,
  Trash2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { DailySiteReport, ProjectFile } from '../types';
import { exportDailyReportsCsv } from '../utils/exportUtils';

interface DailyReportsModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: ProjectFile[];
  activeProjectId: string;
  reports: DailySiteReport[];
  onSaveReports: (updated: DailySiteReport[]) => void;
  defaultInspectorName?: string;
}

export const DailyReportsModal: React.FC<DailyReportsModalProps> = ({
  isOpen,
  onClose,
  projects,
  activeProjectId,
  reports,
  onSaveReports,
  defaultInspectorName = 'م. أحمد هليل الذبياني',
}) => {
  const { language, dir } = useI18n();
  const isAr = language === 'ar';

  const [projectFilter, setProjectFilter] = useState<string>(activeProjectId || 'all');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create form state
  const [formProjectId, setFormProjectId] = useState<string>(
    activeProjectId || projects[0]?.id || ''
  );
  const [formDate, setFormDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [formWeather, setFormWeather] = useState<string>(isAr ? 'مشمس وجاف' : 'Sunny & Dry');
  const [formTemp, setFormTemp] = useState<number>(36);
  const [formWind, setFormWind] = useState<number>(14);
  const [formManpowerTotal, setFormManpowerTotal] = useState<number>(32);
  const [formManpowerBreakdown, setFormManpowerBreakdown] = useState<string>('');
  const [formEquipment, setFormEquipment] = useState<string>('');
  const [formExecutedWorks, setFormExecutedWorks] = useState<string>('');
  const [formNotes, setFormNotes] = useState<string>('');
  const [formInspector, setFormInspector] = useState<string>(defaultInspectorName);

  const filteredReports = useMemo(() => {
    const list =
      projectFilter === 'all'
        ? reports
        : reports.filter((r) => r.projectId === projectFilter);
    return [...list].sort((a, b) => b.date.localeCompare(a.date));
  }, [reports, projectFilter]);

  const activeReport = useMemo(() => {
    return (
      filteredReports.find((r) => r.id === selectedReportId) ||
      filteredReports[0] ||
      null
    );
  }, [filteredReports, selectedReportId]);

  if (!isOpen) return null;

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetProject =
      projects.find((p) => p.id === formProjectId) || projects[0];
    if (!targetProject || !formExecutedWorks.trim()) return;

    const newReport: DailySiteReport = {
      id: `dr-${Date.now()}`,
      projectId: targetProject.id,
      projectName: targetProject.name,
      date: formDate || new Date().toISOString().split('T')[0],
      weatherCondition: formWeather.trim() || (isAr ? 'مستقر' : 'Clear'),
      temperatureC: Number(formTemp) || 32,
      windKmh: Number(formWind) || 12,
      manpowerTotal: Number(formManpowerTotal) || 0,
      manpowerBreakdown: formManpowerBreakdown.trim() || '-',
      equipmentOnSite: formEquipment.trim() || '-',
      executedWorks: formExecutedWorks.trim(),
      fieldNotes: formNotes.trim() || '-',
      inspectorName: formInspector.trim() || defaultInspectorName,
      createdAt: new Date().toISOString(),
    };

    const updated = [newReport, ...reports];
    onSaveReports(updated);
    setSelectedReportId(newReport.id);
    setIsCreating(false);
    setFormExecutedWorks('');
    setFormNotes('');
  };

  const handleDelete = (id: string) => {
    const updated = reports.filter((r) => r.id !== id);
    onSaveReports(updated);
    setConfirmDeleteId(null);
    if (selectedReportId === id) {
      setSelectedReportId(updated[0]?.id || null);
    }
  };

  return (
    <div
      dir={dir}
      className="report-modal-wrapper fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="report-modal-card w-full max-w-5xl bg-[#0b1222] border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="px-5 py-4 bg-[#070b14] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white font-serif">
                {isAr ? 'التقارير اليومية للمواقع الإنشائية' : 'Daily Site Execution Reports'}
              </h2>
              <p className="text-xs text-slate-400">
                {isAr
                  ? 'توثيق الطقس والعمالة والمعدات والأعمال المنفذة يومياً مع طباعة A4 وتصدير CSV'
                  : 'Daily tracking of weather, manpower, equipment, and executed works with A4 print and CSV export'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-slate-200"
            >
              <option value="all">{isAr ? 'جميع المشاريع' : 'All Projects'}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              id="daily-reports-export-csv"
              onClick={() => exportDailyReportsCsv(filteredReports, language)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-emerald-300 text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              id="daily-reports-print-btn"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 text-xs font-bold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isAr ? 'طباعة A4' : 'Print A4'}</span>
            </button>

            <button
              type="button"
              id="daily-reports-new-btn"
              onClick={() => {
                setIsCreating(true);
                setFormProjectId(
                  projectFilter !== 'all' ? projectFilter : activeProjectId || projects[0]?.id || ''
                );
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'تقرير يومي جديد' : 'New Daily Report'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Reports List (hidden on print) */}
          <div className="lg:col-span-4 space-y-2.5 print:hidden">
            <div className="text-xs font-bold text-slate-400">
              {isAr ? `السجلات (${filteredReports.length})` : `Reports (${filteredReports.length})`}
            </div>
            <div className="space-y-2 max-h-[62vh] overflow-y-auto pr-1">
              {filteredReports.map((rep) => {
                const isSelected = activeReport?.id === rep.id && !isCreating;
                return (
                  <div
                    key={rep.id}
                    onClick={() => {
                      setIsCreating(false);
                      setSelectedReportId(rep.id);
                    }}
                    className={`p-3 rounded-2xl border transition-colors cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-slate-900 border-emerald-500/70'
                        : 'bg-[#070b14] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-emerald-300 tabular-nums">{rep.date}</span>
                      <span className="text-[11px] font-bold text-amber-300 tabular-nums">
                        {rep.temperatureC}°C • {rep.manpowerTotal} {isAr ? 'عامل' : 'workers'}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-white line-clamp-1">{rep.projectName}</div>
                    <div className="text-[11px] text-slate-400 line-clamp-2">{rep.executedWorks}</div>
                  </div>
                );
              })}
              {filteredReports.length === 0 && (
                <div className="p-6 rounded-2xl bg-[#070b14] border border-slate-800 text-center text-xs text-slate-500">
                  {isAr ? 'لا توجد تقارير يومية لهذا المشروع حتى الآن.' : 'No daily reports recorded for this filter.'}
                </div>
              )}
            </div>
          </div>

          {/* Right Detail / Print Sheet or Create Form */}
          <div className="lg:col-span-8 print:col-span-12">
            {isCreating ? (
              <form
                onSubmit={handleCreateSubmit}
                className="p-5 rounded-2xl bg-[#070b14] border border-slate-800 space-y-4 print:hidden"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="text-sm font-black text-emerald-300">
                    {isAr ? 'إنشاء تقرير موقع يومي جديد' : 'Create New Daily Site Report'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {isAr ? 'المشروع *' : 'Project *'}
                    </label>
                    <select
                      required
                      value={formProjectId}
                      onChange={(e) => setFormProjectId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {isAr ? 'التاريخ *' : 'Date *'}
                    </label>
                    <input
                      type="date"
                      required
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {isAr ? 'حالة الطقس' : 'Weather'}
                    </label>
                    <input
                      type="text"
                      value={formWeather}
                      onChange={(e) => setFormWeather(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {isAr ? 'الحرارة (°C)' : 'Temp (°C)'}
                    </label>
                    <input
                      type="number"
                      value={formTemp}
                      onChange={(e) => setFormTemp(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {isAr ? 'الرياح (كم/س)' : 'Wind (km/h)'}
                    </label>
                    <input
                      type="number"
                      value={formWind}
                      onChange={(e) => setFormWind(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {isAr ? 'إجمالي العمالة' : 'Manpower Total'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formManpowerTotal}
                      onChange={(e) => setFormManpowerTotal(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {isAr ? 'توزيع التخصصات والعمالة' : 'Manpower Breakdown'}
                    </label>
                    <input
                      type="text"
                      value={formManpowerBreakdown}
                      onChange={(e) => setFormManpowerBreakdown(e.target.value)}
                      placeholder={isAr ? 'مثال: 12 حداد، 10 نجار، 10 عمال' : 'e.g. 12 steel fixers, 10 carpenters'}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {isAr ? 'المعدات والآليات بالموقع' : 'Equipment on Site'}
                    </label>
                    <input
                      type="text"
                      value={formEquipment}
                      onChange={(e) => setFormEquipment(e.target.value)}
                      placeholder={isAr ? 'مثال: رافعة برجية، مضخة خرسانة، هزازات' : 'e.g. Tower crane, pump, vibrators'}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    {isAr ? 'ملخص الأعمال المنفذة اليوم *' : 'Executed Works Summary *'}
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={formExecutedWorks}
                    onChange={(e) => setFormExecutedWorks(e.target.value)}
                    placeholder={isAr ? 'اذكر الأعمال المنفذة ومناطق الصب أو التشطيب أو البنية التحتية...' : 'Describe today executed works and inspected zones...'}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {isAr ? 'ملاحظات ميدانية وتوصيات السلامة' : 'Field & Safety Notes'}
                    </label>
                    <input
                      type="text"
                      value={formNotes}
                      onChange={(e) => setFormNotes(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      {isAr ? 'المهندس المراقب' : 'Site Inspector'}
                    </label>
                    <input
                      type="text"
                      value={formInspector}
                      onChange={(e) => setFormInspector(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  id="daily-report-submit-btn"
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  {isAr ? 'حفظ التقرير اليومي' : 'Save Daily Report'}
                </button>
              </form>
            ) : activeReport ? (
              <div className="report-page-sheet bg-white text-slate-900 rounded-2xl p-5 sm:p-6 space-y-4 border border-slate-300">
                {/* Report Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-slate-900 pb-3">
                  <div>
                    <div className="text-[11px] font-bold text-amber-700">
                      {isAr ? 'التقرير اليومي المعتمد لسير العمل — SBC' : 'Certified Daily Site Report — SBC'}
                    </div>
                    <h3 className="text-base sm:text-lg font-black text-slate-900 font-serif mt-0.5">
                      {activeReport.projectName}
                    </h3>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {isAr ? 'التاريخ:' : 'Date:'} <span className="font-bold">{activeReport.date}</span> |{' '}
                      {isAr ? 'المراقب:' : 'Inspector:'} <span className="font-bold">{activeReport.inspectorName}</span>
                    </div>
                  </div>

                  <div className="print:hidden">
                    {confirmDeleteId !== activeReport.id ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(activeReport.id)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'حذف' : 'Delete'}</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-300 px-2 py-1 rounded-lg">
                        <button
                          type="button"
                          onClick={() => handleDelete(activeReport.id)}
                          className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          {isAr ? 'تأكيد' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                        >
                          {isAr ? 'إلغاء' : 'Cancel'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Weather & Manpower Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-black text-slate-700">
                      <CloudSun className="w-4 h-4 text-amber-600" />
                      <span>{isAr ? 'حالة الطقس والمناخ' : 'Weather & Climate'}</span>
                    </div>
                    <div className="text-xs text-slate-800 font-bold">{activeReport.weatherCondition}</div>
                    <div className="text-[11px] text-slate-600">
                      {activeReport.temperatureC}°C — {isAr ? 'الرياح' : 'Wind'}: {activeReport.windKmh} km/h
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-black text-slate-700">
                      <Users className="w-4 h-4 text-emerald-700" />
                      <span>{isAr ? 'القوى العاملة بالموقع' : 'Site Manpower'}</span>
                    </div>
                    <div className="text-sm font-black text-slate-900">
                      {activeReport.manpowerTotal} {isAr ? 'فرداً' : 'workers'}
                    </div>
                    <div className="text-[11px] text-slate-600">{activeReport.manpowerBreakdown}</div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-black text-slate-700">
                      <Wrench className="w-4 h-4 text-sky-700" />
                      <span>{isAr ? 'المعدات والآليات' : 'Equipment'}</span>
                    </div>
                    <div className="text-xs text-slate-700 leading-relaxed">{activeReport.equipmentOnSite}</div>
                  </div>
                </div>

                {/* Executed Works */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="text-xs font-black text-slate-800">
                    {isAr ? 'الأعمال الهندسية المنفذة والجارية' : 'Executed & Ongoing Site Works'}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                    {activeReport.executedWorks}
                  </p>
                </div>

                {/* Field Notes */}
                <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                  <div className="text-xs font-black text-amber-900">
                    {isAr ? 'ملاحظات المهندس المراقب والسلامة (SBC)' : 'Field & SBC Safety Notes'}
                  </div>
                  <p className="text-xs text-amber-950 leading-relaxed">{activeReport.fieldNotes}</p>
                </div>

                <div className="text-[10px] text-slate-500 border-t border-slate-200 pt-2 text-center">
                  تطوير أحمد الذبياني — المدينة المنورة، المملكة العربية السعودية | Ahmed@alzubyani.com | alzubyani.com
                </div>
              </div>
            ) : (
              <div className="p-10 rounded-2xl bg-[#070b14] border border-slate-800 text-center text-xs text-slate-400">
                {isAr
                  ? 'اختر تقريراً يومياً من القائمة أو أنشئ تقريراً جديداً.'
                  : 'Select a daily report from the list or create a new one.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
