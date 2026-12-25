// ============================================================
// Shared-Table Bridge — «لوحة المشروع» Project Board (new page)
// ------------------------------------------------------------
// Joint view over the shared "tasks" collection: for every
// shared task it shows the Inspector's photo (left in RTL layout
// start), the Barcode app's progress_percent, and the last
// update time, with a Refresh button that re-fetches from
// Firestore for real. Reads go through the bridge module only;
// this page never reads the app's local storage, so a fresh scan
// in the Barcode app shows up here after Refresh.
// ============================================================

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, LayoutDashboard, ImageOff, AlertTriangle } from 'lucide-react';
import { useI18n } from '../i18n';
import { listAllTasks, type SharedTask } from './tasksBridge';

function formatUpdatedAt(task: SharedTask): string {
  try {
    const ts = task.updated_at as { toDate?: () => Date } | null | undefined;
    if (ts && typeof ts.toDate === 'function') {
      return ts.toDate().toLocaleString();
    }
  } catch {
    // fall through
  }
  return '—';
}

export const ProjectBoardPage: React.FC = () => {
  const { language } = useI18n();
  const isAr = language === 'ar';
  const [tasks, setTasks] = useState<SharedTask[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await listAllTasks();
    if (result.status === 'ok' && result.tasks) {
      setTasks(result.tasks);
      setError(null);
    } else {
      setError(result.error || 'load-failed');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="flex items-center gap-2 text-lg font-black text-white">
          <LayoutDashboard className="w-5 h-5 text-amber-400" />
          {isAr ? 'لوحة المشروع' : 'Project Board'}
        </h2>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl bg-amber-500 text-slate-950 text-xs font-black hover:bg-amber-400 disabled:opacity-60 cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {isAr ? 'تحديث' : 'Refresh'}
        </button>
      </div>

      <p className="text-xs text-slate-400 font-bold">
        {isAr
          ? 'عرض مشترك: صورة الملاحظة من المراقب الموقعي، ونسبة الإنجاز من تطبيق الباركود، من جدول المهام المشترك نفسه.'
          : 'Joint view: the inspection photo from the Site Inspector and the progress percent from the Barcode app, from the same shared tasks table.'}
      </p>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs font-bold text-red-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {isAr
            ? 'تعذّر جلب بيانات اللوحة من الجدول المشترك حاليًا. بيانات التطبيق المحلية لم تتأثر.'
            : 'Could not load board data from the shared table right now. Local app data is unaffected.'}
        </div>
      )}

      {!loading && !error && tasks.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 px-4 py-8 text-center text-sm font-bold text-slate-400">
          {isAr
            ? 'لا توجد مهام مشتركة بعد. احفظ معاينة جديدة في المراقب وستظهر هنا.'
            : 'No shared tasks yet. Save a new inspection in the Inspector and it will appear here.'}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {tasks.map((task) => {
          const photo =
            (typeof task.imageUrl === 'string' && task.imageUrl) ||
            (typeof task.thumbnailUrl === 'string' && task.thumbnailUrl) ||
            '';
          const progress =
            typeof task.progress_percent === 'number' ? task.progress_percent : 0;
          const title =
            (typeof task.title === 'string' && task.title) || task.task_id;
          const projectName =
            typeof task.projectName === 'string' ? task.projectName : '';
          return (
            <div
              key={task.task_id}
              className="flex gap-3 rounded-2xl border border-slate-800 bg-[#090e1a] p-3"
            >
              {/* Photo (from the Inspector) */}
              <div className="w-28 h-28 shrink-0 overflow-hidden rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center">
                {photo ? (
                  <img
                    src={photo}
                    alt={title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageOff className="w-6 h-6 text-slate-600" />
                )}
              </div>

              {/* Details + progress (from the Barcode app) */}
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="text-sm font-black text-white truncate">{title}</div>
                {projectName && (
                  <div className="text-[11px] font-bold text-slate-400 truncate">
                    {projectName}
                  </div>
                )}
                <div className="text-[11px] font-mono text-slate-500 truncate">
                  {task.task_id} · {task.project_id}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                    />
                  </div>
                  <span className="text-sm font-black text-amber-400 font-mono">
                    {progress}%
                  </span>
                </div>
                <div className="text-[11px] font-bold text-slate-500">
                  {isAr ? 'نسبة الإنجاز من الباركود' : 'Progress from Barcode app'}
                </div>

                <div className="text-[11px] font-bold text-slate-500">
                  {isAr ? 'آخر تحديث:' : 'Last update:'} {formatUpdatedAt(task)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ProjectBoardPage;
