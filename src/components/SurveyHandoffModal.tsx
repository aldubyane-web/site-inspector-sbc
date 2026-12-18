import React, { useRef, useState } from 'react';
import { useI18n } from '../i18n';
import {
  buildGoogleMapsUrl,
  buildOsmUrl,
  latLngToUtmGridReference,
} from '../services/mapService';
import {
  SurveyHandoffPayload,
  buildSurveyHandoffText,
  exportSurveyHandoffCsv,
  exportSurveyHandoffPdf,
  exportSurveyHandoffXlsx,
} from '../utils/exportUtils';
import { LeafletSiteMap } from './LeafletSiteMap';

interface SurveyHandoffModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: SurveyHandoffPayload | null;
}

export const SurveyHandoffModal: React.FC<SurveyHandoffModalProps> = ({
  isOpen,
  onClose,
  payload,
}) => {
  const { language } = useI18n();
  const isEn = language === 'en';
  const [mapLayer, setMapLayer] = useState<'satellite' | 'streets'>('satellite');
  const [copied, setCopied] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const printSheetRef = useRef<HTMLDivElement | null>(null);

  if (!isOpen || !payload) return null;

  const gridRef =
    payload.gridReference || latLngToUtmGridReference(payload.latitude, payload.longitude);
  const googleMapsUrl = buildGoogleMapsUrl(payload.latitude, payload.longitude);
  const osmUrl = buildOsmUrl(payload.latitude, payload.longitude, 17);
  const accText =
    payload.gpsAccuracyMeters !== undefined && Number.isFinite(payload.gpsAccuracyMeters)
      ? `+/- ${payload.gpsAccuracyMeters.toFixed(1)} ${isEn ? 'm' : 'م'}`
      : isEn
      ? 'Manual Map Pin'
      : 'تحديد يدوي على الخريطة';

  const handleCopyText = async () => {
    const txt = buildSurveyHandoffText(
      { ...payload, gridReference: gridRef },
      language
    );
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleExportPdf = async () => {
    if (!printSheetRef.current) return;
    setExportingPdf(true);
    try {
      await exportSurveyHandoffPdf(
        printSheetRef.current,
        isEn ? `survey-handoff-${payload.id}.pdf` : `التسليم-المساحي-${payload.id}.pdf`
      );
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto report-modal-wrapper"
      dir={isEn ? 'ltr' : 'rtl'}
    >
      <div className="w-full max-w-4xl max-h-[94vh] overflow-y-auto bg-[#0b1222] border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col report-modal-card">
        {/* Header Bar */}
        <div className="px-5 py-4 border-b border-slate-800 bg-[#070b14] flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-bold">
              {isEn ? 'SURVEY TEAM HANDOFF SHEET' : 'نموذج التسليم المساحي للميدان'}
            </span>
            <h3 className="text-base sm:text-lg font-extrabold text-white mt-1">
              {payload.title}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyText}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition-colors cursor-pointer"
            >
              {copied
                ? isEn
                  ? 'Copied Survey Text'
                  : 'تم نسخ بيانات المساحة'
                : isEn
                ? 'Copy Handoff Text'
                : 'نسخ نموذج المساحة'}
            </button>
            <button
              type="button"
              onClick={() => exportSurveyHandoffXlsx({ ...payload, gridReference: gridRef }, language)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-xs font-bold text-emerald-300 transition-colors cursor-pointer"
            >
              {isEn ? 'Excel (.xlsx)' : 'تصدير Excel'}
            </button>
            <button
              type="button"
              onClick={() => exportSurveyHandoffCsv({ ...payload, gridReference: gridRef }, language)}
              className="px-3 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/40 text-xs font-bold text-sky-300 transition-colors cursor-pointer"
            >
              {isEn ? 'CSV' : 'ملف CSV'}
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportingPdf}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60"
            >
              {exportingPdf
                ? isEn
                  ? 'Generating PDF...'
                  : 'جاري التصدير...'
                : isEn
                ? 'Export PDF'
                : 'تصدير PDF'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              {isEn ? 'Print A4' : 'طباعة A4'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900/60 border border-rose-500/30 text-xs font-bold text-rose-200 transition-colors cursor-pointer"
            >
              {isEn ? 'Close' : 'إغلاق'}
            </button>
          </div>
        </div>

        {/* Interactive Satellite Map Preview (non-print dark UI) */}
        <div className="p-4 sm:p-5 border-b border-slate-800/80 space-y-3 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMapLayer('satellite')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  mapLayer === 'satellite'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                {isEn ? 'Esri World Satellite' : 'أقمار صناعية (Esri)'}
              </button>
              <button
                type="button"
                onClick={() => setMapLayer('streets')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  mapLayer === 'streets'
                    ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                {isEn ? 'OpenStreetMap Streets' : 'خريطة الشوارع (OSM)'}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={osmUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-sky-300"
              >
                {isEn ? 'Open in OpenStreetMap' : 'فتح في OpenStreetMap'}
              </a>
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-xs font-bold text-emerald-300"
              >
                {isEn ? 'Open in Google Maps' : 'فتح في خرائط Google'}
              </a>
            </div>
          </div>

          <LeafletSiteMap
            latitude={payload.latitude}
            longitude={payload.longitude}
            zoom={17}
            baseLayer={mapLayer}
            draggablePin={false}
            heightClassName="h-[230px]"
            primaryPinLabel={payload.locationName}
          />
        </div>

        {/* Printable A4 Survey Handoff Sheet */}
        <div className="p-4 sm:p-6 bg-slate-900/50">
          <div
            ref={printSheetRef}
            id="official-printable-report"
            className="bg-white text-slate-900 rounded-xl p-6 sm:p-8 shadow-xl space-y-5 report-memo-a4"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-800 pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  {isEn ? 'SMART SITE INSPECTOR — SURVEY HANDOFF' : 'مراقب الموقع الهندسي — وثيقة التسليم المساحي'}
                </p>
                <h2 className="text-xl font-extrabold text-slate-900 mt-1">
                  {payload.title}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {isEn ? 'Project:' : 'المشروع:'} <strong className="text-slate-900">{payload.projectName}</strong>
                  {' | '}
                  {isEn ? 'Reference ID:' : 'الرقم المرجعي:'} <strong className="font-mono">{payload.id}</strong>
                </p>
              </div>
              <div className="text-xs bg-slate-100 border border-slate-300 rounded-lg px-3 py-2 space-y-0.5">
                <div>
                  <span className="text-slate-500">{isEn ? 'Captured At:' : 'وقت الالتقاط:'}</span>{' '}
                  <strong className="font-mono">{payload.capturedAt}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{isEn ? 'Severity:' : 'الخطورة:'}</span>{' '}
                  <strong className="uppercase">{payload.severity}</strong>
                </div>
              </div>
            </div>

            {/* Survey Coordinates & Grid Reference Table */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-slate-300 bg-slate-50 space-y-1.5">
                <div className="font-bold text-slate-700 border-b border-slate-200 pb-1">
                  {isEn ? 'GPS & Geodetic Survey Data' : 'البيانات المساحية والإحداثيات الجغرافية'}
                </div>
                <div>
                  <span className="text-slate-500">{isEn ? 'Site Name:' : 'اسم الموقع:'}</span>{' '}
                  <strong className="text-slate-900">{payload.locationName}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{isEn ? 'Latitude / Longitude:' : 'خط العرض / خط الطول:'}</span>{' '}
                  <strong className="font-mono text-slate-950" dir="ltr">
                    {payload.latitude.toFixed(6)}, {payload.longitude.toFixed(6)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">{isEn ? 'GPS Accuracy:' : 'دقة القياس (GPS):'}</span>{' '}
                  <strong className="font-mono text-emerald-800">{accText}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{isEn ? 'Grid Reference:' : 'المرجع الشبكي (Grid):'}</span>{' '}
                  <strong className="font-mono text-slate-950 block mt-0.5" dir="ltr">
                    {gridRef}
                  </strong>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-slate-300 bg-slate-50 space-y-1.5">
                <div className="font-bold text-slate-700 border-b border-slate-200 pb-1">
                  {isEn ? 'Engineering & SBC Metadata' : 'البيانات الهندسية وكود البناء السعودي'}
                </div>
                <div>
                  <span className="text-slate-500">{isEn ? 'Element Category:' : 'العنصر الإنشائي:'}</span>{' '}
                  <strong className="text-slate-900">{payload.elementCategory}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{isEn ? 'SBC Clause Reference:' : 'مرجع كود SBC:'}</span>{' '}
                  <strong className="text-slate-900">{payload.sbcReference}</strong>
                </div>
                {payload.axisGrid && (
                  <div>
                    <span className="text-slate-500">{isEn ? 'Structural Axis:' : 'المحور الإنشائي:'}</span>{' '}
                    <strong>{payload.axisGrid}</strong>
                  </div>
                )}
                {(payload.floorLevel || payload.elevationLevel) && (
                  <div>
                    <span className="text-slate-500">{isEn ? 'Level / Elevation:' : 'الدور / المنسوب:'}</span>{' '}
                    <strong>{[payload.floorLevel, payload.elevationLevel].filter(Boolean).join(' — ')}</strong>
                  </div>
                )}
                {payload.planPinSummary && (
                  <div>
                    <span className="text-slate-500">{isEn ? 'Plan Pin:' : 'الدبوس على المخطط:'}</span>{' '}
                    <strong className="font-mono">{payload.planPinSummary}</strong>
                  </div>
                )}
              </div>
            </div>

            {payload.correctiveAction && (
              <div className="p-3.5 rounded-lg border border-amber-300 bg-amber-50 text-xs space-y-1">
                <div className="font-bold text-amber-950">
                  {isEn ? 'Required Engineering / Survey Action' : 'الإجراء التصحيحي والمساحي المطلوب'}
                </div>
                <p className="text-slate-800 leading-relaxed">{payload.correctiveAction}</p>
              </div>
            )}

            {/* Before & After Photos if available */}
            {(payload.beforeImageUrl || payload.afterImageUrl) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {payload.beforeImageUrl && (
                  <div className="border border-slate-300 rounded-lg p-2 bg-slate-50">
                    <div className="text-[11px] font-bold text-slate-700 mb-1.5">
                      {isEn ? 'Field Photo (As Found / Before)' : 'صورة الموقع الميدانية (وقت الرصد)'}
                    </div>
                    <img
                      src={payload.beforeImageUrl}
                      alt={payload.title}
                      className="w-full h-44 object-cover rounded border border-slate-200"
                    />
                  </div>
                )}
                {payload.afterImageUrl && (
                  <div className="border border-slate-300 rounded-lg p-2 bg-slate-50">
                    <div className="text-[11px] font-bold text-emerald-800 mb-1.5">
                      {isEn ? 'Verification Photo (After Rectification)' : 'صورة التوثيق بعد المعالجة'}
                    </div>
                    <img
                      src={payload.afterImageUrl}
                      alt={`${payload.title} verification`}
                      className="w-full h-44 object-cover rounded border border-emerald-200"
                    />
                  </div>
                )}
              </div>
            )}

            {/* External Map Links for Digital Copy */}
            <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-[11px] space-y-1">
              <div>
                <span className="font-bold text-slate-700">OpenStreetMap: </span>
                <a href={osmUrl} target="_blank" rel="noopener noreferrer" className="text-sky-700 underline font-mono break-all" dir="ltr">
                  {osmUrl}
                </a>
              </div>
              <div>
                <span className="font-bold text-slate-700">Google Maps: </span>
                <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" className="text-emerald-700 underline font-mono break-all" dir="ltr">
                  {googleMapsUrl}
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SurveyHandoffModal;
