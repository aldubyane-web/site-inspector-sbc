import React, { useRef, useState, useEffect } from 'react';

import { DigitalSignatureParty, TripleSignatures } from '../types';
import { useI18n } from '../i18n';
import { safeTodayDateString } from '../utils/dateUtils';

interface DigitalSignaturePadProps {
  signatures?: TripleSignatures | any;
  onUpdateSignatures?: (signatures: TripleSignatures) => void;
  onSignaturesUpdate?: (signatures: TripleSignatures) => void;
  inspectorDefaultName?: string;
  contractorDefaultName?: string;
  consultantDefaultName?: string;
  isOpen: boolean;
  onClose: () => void;
}

export const DigitalSignaturePad: React.FC<DigitalSignaturePadProps> = ({
  signatures,
  onUpdateSignatures,
  onSignaturesUpdate,
  inspectorDefaultName,
  contractorDefaultName,
  consultantDefaultName,
  isOpen,
  onClose,
}) => {
  const { language, dir, t } = useI18n();

  const handleUpdate = onUpdateSignatures || onSignaturesUpdate || (() => {});

  const normalizedSignatures: TripleSignatures = {
    inspector: {
      role: 'inspector',
      name: (signatures && !Array.isArray(signatures) && signatures.inspector?.name) || inspectorDefaultName || '',
      licenseNumber: (signatures && !Array.isArray(signatures) && signatures.inspector?.licenseNumber) || '',
      organization: (signatures && !Array.isArray(signatures) && signatures.inspector?.organization) || 'المكتب الهندسي / هيئة المهندسين',
      signatureDataUrl: (signatures && !Array.isArray(signatures) && signatures.inspector?.signatureDataUrl) || undefined,
      isSigned: Boolean(signatures && !Array.isArray(signatures) && signatures.inspector?.isSigned),
      timestamp: (signatures && !Array.isArray(signatures) && signatures.inspector?.timestamp) || safeTodayDateString(),
    },
    consultant: {
      role: 'consultant',
      name: (signatures && !Array.isArray(signatures) && signatures.consultant?.name) || consultantDefaultName || 'كود البناء السعودي SBC',
      licenseNumber: (signatures && !Array.isArray(signatures) && signatures.consultant?.licenseNumber) || 'SBC 304 / SBC 302',
      organization: (signatures && !Array.isArray(signatures) && signatures.consultant?.organization) || 'كود البناء السعودي (SBC)',
      signatureDataUrl: (signatures && !Array.isArray(signatures) && signatures.consultant?.signatureDataUrl) || undefined,
      isSigned: Boolean(signatures && !Array.isArray(signatures) && signatures.consultant?.isSigned),
      timestamp: (signatures && !Array.isArray(signatures) && signatures.consultant?.timestamp) || safeTodayDateString(),
    },
    owner: {
      role: 'owner',
      name: (signatures && !Array.isArray(signatures) && signatures.owner?.name) || contractorDefaultName || '',
      licenseNumber: (signatures && !Array.isArray(signatures) && signatures.owner?.licenseNumber) || '',
      organization: (signatures && !Array.isArray(signatures) && signatures.owner?.organization) || 'المقاول المنفذ للمشروع',
      signatureDataUrl: (signatures && !Array.isArray(signatures) && signatures.owner?.signatureDataUrl) || undefined,
      isSigned: Boolean(signatures && !Array.isArray(signatures) && signatures.owner?.isSigned),
      timestamp: (signatures && !Array.isArray(signatures) && signatures.owner?.timestamp) || safeTodayDateString(),
    },
  };

  const [activeTab, setActiveTab] = useState<'inspector' | 'consultant' | 'owner'>('inspector');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [hasDrawn, setHasDrawn] = useState<boolean>(false);

  // Local state for the active tab's metadata
  const currentParty = normalizedSignatures[activeTab];
  const [name, setName] = useState<string>(currentParty.name || '');
  const [license, setLicense] = useState<string>(currentParty.licenseNumber || '');
  const [org, setOrg] = useState<string>(currentParty.organization || '');
  const [date, setDate] = useState<string>(
    currentParty.timestamp || safeTodayDateString()
  );

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    ctx.beginPath();
    ctx.moveTo(clientX - rect.left, clientY - rect.top);
    ctx.strokeStyle = '#38bdf8'; // Blue signature ink
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  useEffect(() => {
    const party = normalizedSignatures[activeTab];
    setName(party?.name || '');
    setLicense(party?.licenseNumber || '');
    setOrg(party?.organization || '');
    setDate(party?.timestamp || safeTodayDateString());
    clearCanvas();

    // If already has signature data url, load it onto canvas
    if (party?.signatureDataUrl && canvasRef.current) {
      const img = new Image();
      img.onload = () => {
        const ctx = canvasRef.current?.getContext('2d');
        if (ctx && canvasRef.current) {
          ctx.drawImage(img, 0, 0, canvasRef.current.width, canvasRef.current.height);
          setHasDrawn(true);
        }
      };
      img.src = party.signatureDataUrl;
    }
  }, [activeTab, isOpen]);

  const handleSaveSignature = () => {
    const canvas = canvasRef.current;
    const signatureDataUrl = canvas ? canvas.toDataURL('image/png') : undefined;

    const updatedParty: DigitalSignatureParty = {
      name,
      licenseNumber: license,
      organization: org,
      timestamp: date,
      signatureDataUrl: hasDrawn ? signatureDataUrl : currentParty.signatureDataUrl,
      isSigned: hasDrawn || Boolean(currentParty.signatureDataUrl),
    };

    handleUpdate({
      ...normalizedSignatures,
      [activeTab]: updatedParty,
    });
  };

  if (!isOpen) return null;

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-[#0b1120] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            
            <div>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-bold text-xs border border-emerald-500/30">
                {language === 'ar' ? 'الاعتماد والتوقيع الرقمي للمشروع' : 'Digital Project Endorsement'}
              </span>
              <h3 className="text-base font-bold text-white mt-1">
                {language === 'ar'
                  ? 'اعتماد الفحص الفني (المهندس المراقب / كود البناء السعودي SBC / المالك)'
                  : 'Official Verification & SBC Compliance Panel'}
              </h3>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="grid grid-cols-3 bg-slate-900/90 border-b border-slate-800 p-2 gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              handleSaveSignature();
              setActiveTab('inspector');
            }}
            className={`py-2 px-3 rounded-xl flex items-center justify-center gap-2 transition-all ${
              activeTab === 'inspector'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            
            <span>{language === 'ar' ? 'المهندس الفاحص (SCE)' : 'Inspector (SCE)'}</span>
            
          </button>

          <button
            type="button"
            onClick={() => {
              handleSaveSignature();
              setActiveTab('consultant');
            }}
            className={`py-2 px-3 rounded-xl flex items-center justify-center gap-2 transition-all ${
              activeTab === 'consultant'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            
            <span>{language === 'ar' ? 'اعتماد كود البناء السعودي (SBC)' : 'SBC Code Endorsement'}</span>
            
          </button>

          <button
            type="button"
            onClick={() => {
              handleSaveSignature();
              setActiveTab('owner');
            }}
            className={`py-2 px-3 rounded-xl flex items-center justify-center gap-2 transition-all ${
              activeTab === 'owner'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            
            <span>{language === 'ar' ? 'المالك / ممثل المشروع' : 'Owner / Client'}</span>
            
          </button>
        </div>

        {/* Form & Canvas Body */}
        <div className="p-6 overflow-y-auto space-y-4 text-sm flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                {activeTab === 'inspector'
                  ? language === 'ar' ? 'اسم المهندس الفاحص المشرف:' : 'Inspector Engineer Name:'
                  : activeTab === 'consultant'
                  ? language === 'ar' ? 'المسؤول المرجعي لكود SBC:' : 'SBC Verification Officer:'
                  : language === 'ar' ? 'اسم المالك / ممثل الجهة:' : 'Owner / Entity Representative:'}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={language === 'ar' ? 'م. أحمد هليل الذبياني...' : 'Eng. Ahmed Hulaiel Al-Dubyane...'}
                className="w-full bg-slate-900 text-white text-xs px-3.5 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                {activeTab === 'inspector'
                  ? language === 'ar' ? 'رقم الاعتماد المهني (SCE):' : 'SCE License Number:'
                  : activeTab === 'consultant'
                  ? language === 'ar' ? 'رمز المعيار المعتمد (SBC):' : 'SBC Standard Reference:'
                  : language === 'ar' ? 'الجهة / اسم المشروع:' : 'Entity / Project Name:'}
              </label>
              <input
                type="text"
                value={license}
                onChange={(e) => setLicense(e.target.value)}
                placeholder="SCE-884219 / ترخيص 1042..."
                className="w-full bg-slate-900 text-white text-xs px-3.5 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:border-sky-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                {language === 'ar' ? 'الجهة أو المكتب التابع له:' : 'Company / Department:'}
              </label>
              <input
                type="text"
                value={org}
                onChange={(e) => setOrg(e.target.value)}
                placeholder="الإدارة العامة للإشراف الفني / مكتب الاستشارات..."
                className="w-full bg-slate-900 text-white text-xs px-3.5 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                {language === 'ar' ? 'تاريخ الاعتماد والتوقيع:' : 'Endorsement Date:'}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-slate-900 text-white text-xs px-3.5 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* Interactive Signature Canvas */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-sky-400 flex items-center gap-1.5">
                
                <span>{language === 'ar' ? 'لوحة التوقيع الحي (وقع باللمس أو الماوس):' : 'Interactive Signature Pad:'}</span>
              </label>
              <button
                type="button"
                onClick={clearCanvas}
                className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 font-bold"
              >
                
                <span>{language === 'ar' ? 'مسح التوقيع' : 'Clear Pad'}</span>
              </button>
            </div>

            <div className="relative rounded-2xl border border-sky-500/30 bg-slate-950 p-2 shadow-inner">
              <canvas
                ref={canvasRef}
                width={560}
                height={160}
                className="w-full h-36 bg-[#030712] rounded-xl cursor-crosshair touch-none"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
              />
              {!hasDrawn && !currentParty.signatureDataUrl && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-600 text-xs font-medium">
                  {language === 'ar' ? 'انقر واسحب هنا لرسم التوقيع المعتمد' : 'Click and draw signature here'}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-900 border-t border-slate-800 flex items-center justify-between">
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <span>
              {language === 'ar'
                ? `حالة الاعتماد: ${
                    normalizedSignatures.inspector?.isSigned ? 'المراقب الفاحص ' : 'المراقب الفاحص '
                  } | ${normalizedSignatures.consultant?.isSigned ? 'مطابقة كود SBC ' : 'مطابقة كود SBC '} | ${
                    normalizedSignatures.owner?.isSigned ? 'إدارة المشروع ' : 'إدارة المشروع '
                  }`
                : `Status: Inspector ${normalizedSignatures.inspector?.isSigned ? '' : ''} | SBC Code ${normalizedSignatures.consultant?.isSigned ? '' : ''} | Project Owner ${normalizedSignatures.owner?.isSigned ? '' : ''}`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                handleSaveSignature();
                onClose();
              }}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg"
            >
              
              <span>{language === 'ar' ? 'حفظ وتثبيت التوقيعات بالتقرير' : 'Save Signatures to Report'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
