import React, { useState, useEffect } from 'react';

import { useI18n } from '../i18n';
import { BoundingBox, SeverityLevel } from '../types';

export interface LightboxFinding {
  id: string;
  title: string;
  severity: SeverityLevel;
  boundingBox: BoundingBox;
}

interface ImageLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  title: string;
  subtitle?: string;
  findings?: LightboxFinding[];
  type?: 'site' | 'blueprint';
}

export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({
  isOpen,
  onClose,
  imageUrl,
  title,
  subtitle,
  findings = [],
  type = 'site',
}) => {
  const { language, dir } = useI18n();
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [showAnnotations, setShowAnnotations] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [downloadSuccess, setDownloadSuccess] = useState<boolean>(false);

  // Reset states on open
  useEffect(() => {
    if (isOpen) {
      setZoomLevel(1);
      setShowAnnotations(true);
      setIsFullscreen(false);
      setDownloadSuccess(false);
    }
  }, [isOpen]);

  // Keyboard shortcut listener: Esc to close, +/- to zoom
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        setZoomLevel((prev) => Math.min(3, prev + 0.25));
      } else if (e.key === '-' || e.key === '_') {
        setZoomLevel((prev) => Math.max(0.5, prev - 0.25));
      } else if (e.key === '0') {
        setZoomLevel(1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !imageUrl) return null;

  const handleZoomIn = () => setZoomLevel((prev) => Math.min(3.5, Number((prev + 0.25).toFixed(2))));
  const handleZoomOut = () => setZoomLevel((prev) => Math.max(0.5, Number((prev - 0.25).toFixed(2))));
  const handleResetZoom = () => setZoomLevel(1);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
    }
  };

  const handleDownload = () => {
    try {
      const a = document.createElement('a');
      a.href = imageUrl;
      a.download = type === 'blueprint' ? 'SBC_Approved_Blueprint.png' : 'SBC_Site_Inspection_Photo.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 2500);
    } catch {
      // fallback
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 overflow-hidden bg-slate-950/95 backdrop-blur-md flex flex-col print:hidden animate-fade-in select-none"
      onClick={onClose}
    >
      {/* Top Controls Bar */}
      <div 
        dir={dir}
        onClick={(e) => e.stopPropagation()}
        className="w-full bg-[#080e1c]/90 border-b border-slate-800/90 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-lg z-20"
      >
        {/* Title & Metadata */}
        <div className="flex items-center gap-3 min-w-0">
          

          <div className="truncate">
            <h3 className="text-sm sm:text-base font-bold text-white truncate font-serif">
              {title}
            </h3>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              {subtitle && <span>{subtitle}</span>}
              <span className="text-slate-600">•</span>
              <span className="font-mono text-amber-400 font-bold">{Math.round(zoomLevel * 100)}%</span>
              {findings.length > 0 && (
                <>
                  <span className="text-slate-600">•</span>
                  <span className="text-rose-400 font-bold">{findings.length} {language === 'ar' ? 'ملاحظات مرصودة' : 'findings'}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Action & Zoom Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {/* Zoom Controls */}
          <div className="flex items-center bg-slate-900 border border-slate-700/80 rounded-xl p-1 gap-1">
            <button
              onClick={handleZoomOut}
              disabled={zoomLevel <= 0.5}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-40 transition-all cursor-pointer"
              title={language === 'ar' ? 'تصغير (-)' : 'Zoom Out (-)'}
            >
              <span className="text-sm leading-none font-bold">−</span>
            </button>

            <span className="text-xs font-mono text-slate-200 px-2 min-w-[48px] text-center font-bold">
              {Math.round(zoomLevel * 100)}%
            </span>

            <button
              onClick={handleZoomIn}
              disabled={zoomLevel >= 3.5}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-40 transition-all cursor-pointer"
              title={language === 'ar' ? 'تكبير (+)' : 'Zoom In (+)'}
            >
              <span className="text-sm leading-none font-bold">+</span>
            </button>

            <button
              onClick={handleResetZoom}
              className="p-1.5 rounded-lg text-slate-300 hover:text-amber-400 hover:bg-slate-800 transition-all cursor-pointer"
              title={language === 'ar' ? 'إعادة ضبط الحجم (100%)' : 'Reset Size (100%)'}
            >
              <span className="text-[11px] font-bold">100%</span>
            </button>
          </div>

          {/* Toggle Bounding Boxes if Findings Exist */}
          {findings.length > 0 && (
            <button
              onClick={() => setShowAnnotations(!showAnnotations)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                showAnnotations
                  ? 'bg-rose-950/80 text-rose-300 border-rose-700/80 shadow'
                  : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
              }`}
              title={language === 'ar' ? 'إظهار/إخفاء مربعات العيوب' : 'Toggle Defect Bounding Boxes'}
            >
              
              <span className="inline">
                {language === 'ar' ? 'مربعات الرصد' : 'Annotations'}
              </span>
            </button>
          )}

          {/* Download Original Photo */}
          <button
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-amber-400 border border-slate-700 text-xs font-bold transition-all cursor-pointer"
            title={language === 'ar' ? 'تحميل الصورة الأصلية' : 'Download Original Image'}
          >
            
            <span className="inline">
              {downloadSuccess ? (language === 'ar' ? 'تم الحفظ!' : 'Saved!') : (language === 'ar' ? 'حفظ الصورة' : 'Download')}
            </span>
          </button>

          {/* Fullscreen API Toggle */}
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 transition-all cursor-pointer hidden sm:flex"
            title={language === 'ar' ? 'ملء الشاشة' : 'Fullscreen'}
          >
            <span className="text-[11px] font-bold">{language === "ar" ? "تصغير" : "Min"}</span>
          </button>

          {/* Close Button */}
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-800 transition-all cursor-pointer flex items-center justify-center"
            title={language === 'ar' ? 'إغلاق (Esc)' : 'Close (Esc)'}
          >
            <span className="text-base leading-none font-bold">×</span>
          </button>
        </div>
      </div>

      {/* Main Image Viewer Stage */}
      <div 
        className="flex-1 w-full h-full overflow-auto flex items-center justify-center p-4 sm:p-8"
        onClick={(e) => {
          // If user clicked the blank backdrop, close
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <div 
          onClick={(e) => e.stopPropagation()}
          className="relative max-w-full max-h-full transition-transform duration-200 ease-out shadow-2xl rounded-2xl overflow-hidden border border-slate-700/80 bg-slate-950 flex items-center justify-center"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          <img
            src={imageUrl}
            alt={title}
            className="max-w-[90vw] max-h-[82vh] w-auto h-auto object-contain block select-none"
            crossOrigin="anonymous"
            draggable={false}
          />

          {/* Overlay Bounding Boxes (if toggled on and findings present) */}
          {showAnnotations && findings.map((f, idx) => {
            const { ymin, xmin, ymax, xmax } = f.boundingBox;
            const isCrit = f.severity === 'critical';
            const isMed = f.severity === 'medium';
            const rawNum = f.id.replace('DEF-', '').replace(/^0+/, '') || String(idx + 1);
            const tagNumber = rawNum.padStart(2, '0');

            return (
              <div
                key={f.id}
                style={{
                  top: `${ymin}%`,
                  left: `${xmin}%`,
                  width: `${Math.max(8, xmax - xmin)}%`,
                  height: `${Math.max(6, ymax - ymin)}%`,
                }}
                className={`absolute border-[3px] rounded pointer-events-none transition-all ${
                  isCrit
                    ? 'border-rose-600 bg-rose-600/30 shadow-[0_0_12px_rgba(225,29,72,0.6)]'
                    : isMed
                    ? 'border-amber-500 bg-amber-500/30 shadow-[0_0_12px_rgba(245,158,11,0.6)]'
                    : 'border-blue-500 bg-blue-500/30 shadow-[0_0_12px_rgba(59,130,246,0.6)]'
                }`}
              >
                {/* Defect Tag Badge */}
                <div
                  className={`absolute -top-3.5 -right-3.5 px-1.5 py-0.5 rounded-full flex items-center justify-center font-black text-xs text-white shadow-lg border-2 border-white ${
                    isCrit ? 'bg-rose-600' : isMed ? 'bg-amber-600' : 'bg-blue-600'
                  }`}
                >
                  #{tagNumber}
                </div>

                {/* Micro Label on hover/zoom */}
                <div className="absolute bottom-0 inset-x-0 bg-slate-950/80 backdrop-blur-xs text-[10px] text-white px-1 py-0.5 truncate font-sans">
                  {f.title}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Information & Keyboard Shortcut Hint Bar */}
      <div 
        dir={dir}
        onClick={(e) => e.stopPropagation()}
        className="w-full bg-[#080e1c]/80 border-t border-slate-800 px-4 py-2 flex items-center justify-between text-xs text-slate-400 shrink-0"
      >
        <div className="flex items-center gap-2">
          
          <span className="text-slate-300 font-semibold">
            {language === 'ar' ? 'عرض الصورة عالية الدقة بدقة أصلية 100%' : 'High-Resolution View with 100% Original Fidelity'}
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-400">
          <span>
            {language === 'ar' ? 'اختصارات: [+] تكبير | [-] تصغير | [0] إعادة ضبط | [Esc] إغلاق' : 'Shortcuts: [+] Zoom In | [-] Zoom Out | [0] Reset | [Esc] Close'}
          </span>
        </div>
      </div>
    </div>
  );
};
