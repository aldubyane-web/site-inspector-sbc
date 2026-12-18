/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Upload Blueprint Modal with the Two Options:
 * 1. 🤖 AI Auto-Scan & Classification (قراءة وتحديد نوع المخطط آلياً)
 * 2. ✍️ Manual Custom Naming & Classification (كتابة الاسم والتصنيف يدوياً)
 */

import React, { useState, useRef, useEffect } from 'react';

import {
  LibraryBlueprintFolder,
  LibraryBlueprintItem,
  BlueprintClassificationResult,
  BOQItem,
} from '../types';
import {
  getBlueprintFolders,
  saveBlueprintFolder,
  saveLibraryBlueprint,
  classifyBlueprintWithAI,
  getCategoryLabel,
  generateDefaultBOQForBlueprint,
} from '../services/blueprintLibraryStorage';
import { useI18n } from '../i18n';

interface UploadBlueprintModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBlueprintSaved: (blueprint: LibraryBlueprintItem) => void;
  initialFolderId?: string;
  preloadedFileDataUrl?: string | null;
  preloadedFileName?: string;
}

export const UploadBlueprintModal: React.FC<UploadBlueprintModalProps> = ({
  isOpen,
  onClose,
  onBlueprintSaved,
  initialFolderId,
  preloadedFileDataUrl,
  preloadedFileName,
}) => {
  const { language, dir } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // File state
  const [fileDataUrl, setFileDataUrl] = useState<string | null>(preloadedFileDataUrl || null);
  const [fileName, setFileName] = useState<string>(preloadedFileName || '');
  const [fileSize, setFileSize] = useState<number>(0);
  const [fileType, setFileType] = useState<'image' | 'pdf'>('image');

  // Classification Mode: 'ai_auto' (الخيار الأول) | 'manual' (الخيار الثاني)
  const [classificationMode, setClassificationMode] = useState<'ai_auto' | 'manual'>('ai_auto');
  const [isScanningAI, setIsScanningAI] = useState<boolean>(false);
  const [aiResult, setAiResult] = useState<BlueprintClassificationResult | null>(null);

  // Folders state
  const [folders, setFolders] = useState<LibraryBlueprintFolder[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string>(initialFolderId || '');
  const [isCreatingFolder, setIsCreatingFolder] = useState<boolean>(false);
  const [newFolderName, setNewFolderName] = useState<string>('');
  const [newFolderType, setNewFolderType] = useState<'type' | 'project'>('type');

  // Blueprint Metadata Form Fields
  const [blueprintName, setBlueprintName] = useState<string>('');
  const [blueprintType, setBlueprintType] = useState<LibraryBlueprintItem['blueprintType']>('sidewalks');
  const [sheetCode, setSheetCode] = useState<string>('');
  const [sbcCodeBasis, setSbcCodeBasis] = useState<string>('SBC 401');
  const [projectName, setProjectName] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [detectedElements, setDetectedElements] = useState<string[]>([]);
  const [billOfQuantities, setBillOfQuantities] = useState<BOQItem[]>([]);
  const [isBOQExpanded, setIsBOQExpanded] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Load folders on open
  useEffect(() => {
    if (isOpen) {
      loadFolders();
      if (preloadedFileDataUrl) {
        setFileDataUrl(preloadedFileDataUrl);
        setFileName(preloadedFileName || 'مخطط_تنفيذي.png');
        handleAutoScan(preloadedFileDataUrl, preloadedFileName || '');
      }
    } else {
      resetForm();
    }
  }, [isOpen, preloadedFileDataUrl]);

  const loadFolders = async () => {
    try {
      const list = await getBlueprintFolders();
      setFolders(list);
      if (!selectedFolderId && list.length > 0) {
        setSelectedFolderId(initialFolderId || list[0].id);
      }
    } catch (e) {
      console.warn('Error loading folders:', e);
    }
  };

  const resetForm = () => {
    setFileDataUrl(null);
    setFileName('');
    setFileSize(0);
    setFileType('image');
    setAiResult(null);
    setIsScanningAI(false);
    setBlueprintName('');
    setSheetCode('');
    setSbcCodeBasis('SBC 401');
    setProjectName('');
    setNotes('');
    setDetectedElements([]);
    setBillOfQuantities([]);
    setIsBOQExpanded(true);
    setErrorMsg(null);
    setIsCreatingFolder(false);
    setNewFolderName('');
    setIsSaving(false);
  };

  // Helper functions for BOQ editing
  const handleAddBOQItem = () => {
    const newItem: BOQItem = {
      id: `boq-manual-${Date.now()}`,
      itemNumber: `${billOfQuantities.length + 1}.1`,
      description: language === 'ar' ? 'بند هندسي جديد وفق المواصفات' : 'New BOQ Item',
      unit: language === 'ar' ? 'م.ط' : 'm',
      quantity: 100,
      unitPrice: 50,
      totalPrice: 5000,
      sbcCode: sbcCodeBasis || 'SBC 401',
      notes: '',
    };
    setBillOfQuantities((prev) => [...prev, newItem]);
  };

  const handleUpdateBOQItem = (index: number, field: keyof BOQItem, val: any) => {
    setBillOfQuantities((prev) => {
      const updated = [...prev];
      const item = { ...updated[index], [field]: val };
      if (field === 'quantity' || field === 'unitPrice') {
        const q = field === 'quantity' ? Number(val) || 0 : Number(item.quantity) || 0;
        const p = field === 'unitPrice' ? Number(val) || 0 : Number(item.unitPrice) || 0;
        item.totalPrice = Math.round(q * p * 100) / 100;
      }
      updated[index] = item;
      return updated;
    });
  };

  const handleDeleteBOQItem = (index: number) => {
    setBillOfQuantities((prev) => prev.filter((_, i) => i !== index));
  };

  const calculateTotalBOQCost = () => {
    return billOfQuantities.reduce((acc, item) => acc + (Number(item.totalPrice) || 0), 0);
  };

  // Handle File Input or Drop
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processSelectedFile(file);
  };

  const processSelectedFile = (file: File) => {
    setErrorMsg(null);
    setFileName(file.name);
    setFileSize(file.size);

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    setFileType(isPdf ? 'pdf' : 'image');

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setFileDataUrl(dataUrl);

      // Trigger AI scan automatically if in AI mode
      if (classificationMode === 'ai_auto') {
        handleAutoScan(dataUrl, file.name);
      } else {
        // In manual mode, prefill clean name
        const clean = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, '');
        if (!blueprintName) setBlueprintName(clean);
      }
    };
    reader.onerror = () => {
      setErrorMsg(language === 'ar' ? 'تعذر قراءة الملف المختار، يرجى إعادة المحاولة' : 'Failed to read file');
    };
    reader.readAsDataURL(file);
  };

  // Option 1: AI Auto-Scan & Classification
  const handleAutoScan = async (dataUrl: string, name: string) => {
    setIsScanningAI(true);
    setErrorMsg(null);
    try {
      const result = await classifyBlueprintWithAI(dataUrl, name, '', language);
      setAiResult(result);
      setBlueprintName(result.suggestedName);
      setBlueprintType(result.blueprintType);
      setSheetCode(result.sheetCode || '');
      setSbcCodeBasis(result.sbcCodeBasis || (language === 'ar' ? 'كود البناء السعودي SBC' : 'Saudi Building Code (SBC)'));
      setDetectedElements(result.detectedElements || []);
      setBillOfQuantities(
        Array.isArray(result.billOfQuantities) && result.billOfQuantities.length > 0
          ? result.billOfQuantities
          : generateDefaultBOQForBlueprint(result.blueprintType)
      );

      // Match folder automatically based on blueprint type
      if (folders.length > 0) {
        let matchedFolder = folders.find((f) => {
          if (result.blueprintType === 'sidewalks' || result.blueprintType === 'roads') {
            return f.id.includes('sidewalk') || f.id.includes('road') || f.name.includes('طرق') || f.name.includes('أرصفة');
          }
          if (result.blueprintType === 'electrical') {
            return f.id.includes('elect') || f.name.includes('كهرب') || f.name.includes('إنارة');
          }
          if (result.blueprintType === 'water_sewage') {
            return f.id.includes('water') || f.name.includes('مياه') || f.name.includes('صرف');
          }
          if (result.blueprintType === 'structural') {
            return f.id.includes('struct') || f.name.includes('إنشائ') || f.name.includes('تسليح');
          }
          return false;
        });
        if (matchedFolder) {
          setSelectedFolderId(matchedFolder.id);
        }
      }
    } catch (err: any) {
      console.warn('AI Scan failed:', err);
      setErrorMsg(
        err?.message ||
          (language === 'ar'
            ? 'تعذّر تصنيف المخطط تلقائياً عبر Gemini. يمكنك إكمال البيانات والتصنيف يدوياً أدناه.'
            : 'AI blueprint scan failed. You can enter the details manually below.')
      );
    } finally {
      setIsScanningAI(false);
    }
  };

  // Quick Create New Folder
  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    const newFolder: LibraryBlueprintFolder = {
      id: `folder-custom-${Date.now()}`,
      name: newFolderName.trim(),
      categoryType: newFolderType,
      color: newFolderType === 'project' ? '#10b981' : '#38bdf8',
      icon: newFolderType === 'project' ? 'Building2' : 'Layers',
      createdAt: new Date().toISOString(),
    };
    await saveBlueprintFolder(newFolder);
    setFolders((prev) => [...prev, newFolder]);
    setSelectedFolderId(newFolder.id);
    setIsCreatingFolder(false);
    setNewFolderName('');
  };

  // Save Blueprint to Library
  const handleSave = async () => {
    if (!fileDataUrl) {
      setErrorMsg(language === 'ar' ? 'يرجى رفع ملف المخطط أولاً' : 'Please upload a blueprint file first');
      return;
    }
    if (!blueprintName.trim()) {
      setErrorMsg(language === 'ar' ? 'يرجى إدخال اسم المخطط' : 'Please specify blueprint title');
      return;
    }
    if (!selectedFolderId) {
      setErrorMsg(language === 'ar' ? 'يرجى تحديد المجلد أو التصنيف' : 'Please select a folder');
      return;
    }

    setIsSaving(true);
    try {
      const finalType = classificationMode === 'ai_auto' && aiResult ? aiResult.blueprintType : blueprintType;
      const typeLabel = getCategoryLabel(finalType);

      const newBlueprint: LibraryBlueprintItem = {
        id: `bp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        folderId: selectedFolderId,
        name: blueprintName.trim(),
        blueprintType: finalType,
        blueprintTypeLabel: typeLabel,
        classificationMethod: classificationMode,
        detectedType: aiResult?.blueprintTypeLabel,
        confidenceScore: aiResult?.confidence || 95,
        sheetCode: sheetCode.trim() || undefined,
        sbcCodeBasis: sbcCodeBasis.trim() || 'كود البناء السعودي SBC',
        fileType,
        fileDataUrl,
        thumbnailUrl: fileDataUrl,
        fileSize: fileSize || 50000,
        fileName: fileName || 'blueprint_file',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        projectName: projectName.trim() || undefined,
        notes: notes.trim() || undefined,
        detectedElements: detectedElements.length > 0 ? detectedElements : undefined,
        billOfQuantities: billOfQuantities.length > 0 ? billOfQuantities : generateDefaultBOQForBlueprint(finalType),
      };

      await saveLibraryBlueprint(newBlueprint);
      onBlueprintSaved(newBlueprint);
      onClose();
    } catch (err) {
      console.error('Failed to save blueprint:', err);
      setErrorMsg(language === 'ar' ? 'حدث خطأ أثناء الحفظ في المكتبة' : 'Failed to save blueprint');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-[#0b1222] border border-sky-500/30 w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden my-auto relative text-slate-100 flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-sky-950/80 via-[#0d1a33] to-slate-900 border-b border-sky-500/30 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-white">
                  {language === 'ar' ? 'إضافة مخطط جديد إلى «مكتبة المخططات»' : 'Add New Blueprint to Library'}
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/40 font-bold">
                  {language === 'ar' ? 'حفظ دائم للأبد' : 'Permanent Storage'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {language === 'ar'
                  ? 'يُحفظ المخطط مرة واحدة ويبقى متاحاً للاختيار بضغطة زر في أي تقرير لاحق'
                  : 'Upload once, keep permanently, and select with one click in any inspection report'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors"
          >
            <span className="text-base leading-none font-bold">×</span>
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2">
                
                <span className="leading-relaxed">{errorMsg}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                {fileDataUrl && (
                  <button
                    type="button"
                    onClick={() => handleAutoScan(fileDataUrl, fileName)}
                    disabled={isScanningAI}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/45 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all duration-150 ease-out active:scale-[0.97] disabled:opacity-50"
                  >
                    
                    <span>{language === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setClassificationMode('manual');
                    if (!blueprintName.trim() && fileName) {
                      setBlueprintName(fileName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim());
                    }
                    setErrorMsg(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all duration-150 ease-out active:scale-[0.97]"
                >
                  
                  <span>{language === 'ar' ? 'التصنيف اليدوي' : 'Manual Setup'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Section 1: File Dropzone / Upload Target */}
          <div className="space-y-2">
            <label className="font-black text-sky-300 block text-xs flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                
                <span>{language === 'ar' ? 'أولاً: ملف المخطط (صورة أو ملف PDF)' : '1. Blueprint File (Image or PDF)'}</span>
              </span>
              {fileDataUrl && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[11px] text-sky-400 hover:text-sky-300 font-bold underline cursor-pointer"
                >
                  {language === 'ar' ? 'تغيير الملف' : 'Change File'}
                </button>
              )}
            </label>

            {!fileDataUrl ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-sky-500/40 hover:border-sky-400 bg-sky-950/15 hover:bg-sky-950/30 rounded-2xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center space-y-2 group"
              >
                
                <div className="space-y-0.5">
                  <span className="font-black text-sm text-slate-200 block">
                    {language === 'ar' ? 'اضغط هنا لرفع المخطط أو اسحب الملف وأفلته' : 'Click to browse or drag & drop blueprint'}
                  </span>
                  <span className="text-slate-400 text-xs block">
                    {language === 'ar' ? 'يدعم الصور عالية الدقة (PNG, JPG, SVG, WEBP) وملفات PDF' : 'Supports high-res images (PNG, JPG, SVG, WEBP) and PDF'}
                  </span>
                </div>
                <span className="px-3 py-1 rounded-lg bg-sky-500 text-slate-950 font-black text-xs shadow-md">
                  {language === 'ar' ? 'اختيار ملف المخطط' : 'Select Blueprint File'}
                </span>
              </div>
            ) : (
              <div className="bg-[#0f172a] border border-sky-500/40 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className="w-14 h-14 rounded-xl bg-slate-900 border border-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                    {fileType === 'pdf' ? (
                      <span className="text-xs font-mono font-black text-sky-300">PDF</span>
                    ) : (
                      <img src={fileDataUrl} alt="Blueprint preview" className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="overflow-hidden">
                    <span className="font-bold text-white text-xs truncate block">{fileName || 'مخطط_معتمد'}</span>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono mt-0.5">
                      <span className="px-1.5 py-0.2 rounded bg-slate-800 text-sky-300 font-bold uppercase">{fileType}</span>
                      <span>{(fileSize / 1024).toFixed(1)} KB</span>
                    </div>
                  </div>
                </div>
                <span className="text-emerald-400 font-bold text-xs flex items-center gap-1 shrink-0 bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-500/40">
                  
                  <span>{language === 'ar' ? 'الملف جاهز' : 'Ready'}</span>
                </span>
              </div>
            )}

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*,application/pdf"
              className="hidden"
            />
          </div>

          {/* Section 2: The Two Core Naming & Classification Options */}
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="font-black text-amber-300 text-xs flex items-center gap-1.5">
                
                <span>{language === 'ar' ? 'ثانياً: اختر طريقة التسمية والتصنيف' : '2. Naming & Classification Method'}</span>
              </span>
              <span className="text-slate-400 text-[11px]">
                {language === 'ar' ? 'تحديد آلي فوري أو تخصيص يدوي حر' : 'Choose AI auto-scan or manual setup'}
              </span>
            </div>

            {/* Two Tabs/Buttons for Option 1 and Option 2 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Option 1: AI Auto-Scan (الخيار الأول) */}
              <button
                type="button"
                onClick={() => {
                  setClassificationMode('ai_auto');
                  if (fileDataUrl && !aiResult) {
                    handleAutoScan(fileDataUrl, fileName);
                  }
                }}
                className={`p-3.5 rounded-2xl border text-right sm:text-start transition-all duration-150 ease-out active:scale-[0.98] cursor-pointer flex flex-col justify-between space-y-2 ${
                  classificationMode === 'ai_auto'
                    ? 'bg-gradient-to-br from-sky-950/90 via-[#0e223d] to-indigo-950/80 border-sky-400 text-white shadow-lg shadow-sky-950/50 ring-1 ring-sky-400/50'
                    : 'bg-[#090f1d] border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    
                    <div>
                      <span className="font-black text-xs block text-white">
                        {language === 'ar' ? 'الخيار الأول: قراءة وتصنيف بالذكاء الاصطناعي' : 'Option 1: AI Auto-Classification'}
                      </span>
                      <span className="text-[10px] text-sky-300 font-bold block">
                        {language === 'ar' ? 'يقرأ المخطط تلقائياً ويحدد نوعه' : 'Auto-reads blueprint & detects type'}
                      </span>
                    </div>
                  </div>
                  {classificationMode === 'ai_auto' && (
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                  )}
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {language === 'ar'
                    ? 'يقوم التطبيق تلقائياً بقراءة محتويات المخطط وتحديد نوعه (مخطط أرصفة / كهرباء / مياه ومناهل / طرق / إنشائي).'
                    : 'App automatically parses the blueprint and determines category, SBC reference & title.'}
                </p>
              </button>

              {/* Option 2: Manual (الخيار الثاني) */}
              <button
                type="button"
                onClick={() => setClassificationMode('manual')}
                className={`p-3.5 rounded-2xl border text-right sm:text-start transition-all duration-150 ease-out active:scale-[0.98] cursor-pointer flex flex-col justify-between space-y-2 ${
                  classificationMode === 'manual'
                    ? 'bg-gradient-to-br from-amber-950/90 via-[#261d0f] to-orange-950/80 border-amber-400 text-white shadow-lg shadow-amber-950/50 ring-1 ring-amber-400/50'
                    : 'bg-[#090f1d] border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    
                    <div>
                      <span className="font-black text-xs block text-white">
                        {language === 'ar' ? 'الخيار الثاني: كتابة الاسم والتصنيف يدوياً' : 'Option 2: Manual Setup'}
                      </span>
                      <span className="text-[10px] text-amber-300 font-bold block">
                        {language === 'ar' ? 'تسمية وتصنيف مخصص بالكامل' : 'Full custom name & category'}
                      </span>
                    </div>
                  </div>
                  {classificationMode === 'manual' && (
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  )}
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {language === 'ar'
                    ? 'تكتب الاسم والتصنيف والمجلد بنفسك يدوياً كما تريد وفق رغبتك واحتياجات المشروع الميداني.'
                    : 'Enter custom name, choose folder and set technical details manually as desired.'}
                </p>
              </button>
            </div>

            {/* Live AI Scanning Indicator */}
            {isScanningAI && (
              <div className="p-3 rounded-2xl bg-sky-950/80 border border-sky-400/60 flex items-center justify-between gap-3 text-sky-200">
                <div className="flex items-center gap-2.5">
                  
                  <span className="font-bold">
                    {language === 'ar'
                      ? 'جاري قراءة المخطط واستخراج الأبعاد ونوع العمل الهندسي بالذكاء الاصطناعي...'
                      : 'AI is reading blueprint details, category and dimensions...'}
                  </span>
                </div>
                <span className="text-[10px] font-mono bg-sky-500/20 px-2 py-0.5 rounded text-sky-300">
                  {language === 'ar' ? 'تحليل ذكي' : 'Scanning'}
                </span>
              </div>
            )}

            {/* AI Detected Result Badge when ready in Option 1 */}
            {classificationMode === 'ai_auto' && aiResult && !isScanningAI && (
              <div className="p-3 rounded-2xl bg-[#091b30] border border-sky-400/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-emerald-400 flex items-center gap-1.5">
                    
                    <span>
                      {language === 'ar'
                        ? `تم التعرف التلقائي بنجاح (دقة ${aiResult.confidence}%)`
                        : `Auto-Detected Successfully (${aiResult.confidence}% confidence)`}
                    </span>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-300 font-bold border border-sky-400/40 text-[10px]">
                    {aiResult.blueprintTypeLabel}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">{aiResult.summary}</p>
                {aiResult.detectedElements && aiResult.detectedElements.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {aiResult.detectedElements.map((el, idx) => (
                      <span key={idx} className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 text-[10px] border border-slate-700">
                        {el}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 3: Metadata Form Inputs (Editable in both modes) */}
          <div className="space-y-3 pt-2 border-t border-slate-800">
            {/* Blueprint Title */}
            <div>
              <label className="font-bold text-slate-300 block mb-1 text-xs">
                {language === 'ar' ? 'اسم المخطط المعتمد' : 'Approved Blueprint Name'}{''}
                <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={blueprintName}
                onChange={(e) => setBlueprintName(e.target.value)}
                placeholder={
                  language === 'ar'
                    ? 'مثال: مخطط أرصفة وبردورات طريق سلطانة أو مخطط كهرباء وإنارة لوحة E-01'
                    : 'e.g. Sidewalk Haunching Details - Road Project'
                }
                className="w-full bg-[#10192e] border border-slate-700 focus:border-sky-400 text-white rounded-xl px-3 py-2 text-xs focus:outline-none font-bold"
              />
            </div>

            {/* Folder & Category Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Folder Selector */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-300 text-xs flex items-center gap-1">
                    
                    <span>{language === 'ar' ? 'المجلد / المشروع' : 'Folder / Project'}</span>
                    <span className="text-rose-400">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsCreatingFolder(!isCreatingFolder)}
                    className="text-[11px] text-sky-400 hover:text-sky-300 font-bold flex items-center gap-0.5 cursor-pointer"
                  >
                    
                    <span>{language === 'ar' ? 'مجلد جديد' : '+ New Folder'}</span>
                  </button>
                </div>

                {!isCreatingFolder ? (
                  <select
                    value={selectedFolderId}
                    onChange={(e) => setSelectedFolderId(e.target.value)}
                    className="w-full bg-[#10192e] border border-slate-700 focus:border-sky-400 text-sky-200 rounded-xl px-3 py-2 text-xs focus:outline-none font-bold"
                  >
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.categoryType === 'project' ? '' : ''} {f.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="space-y-1.5 p-2 rounded-xl bg-[#081224] border border-sky-500/50">
                    <input
                      type="text"
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder={language === 'ar' ? 'اكتب اسم المجلد أو المشروع...' : 'Folder or project name...'}
                      className="w-full bg-[#10192e] border border-slate-700 text-white rounded-lg px-2 py-1 text-xs focus:outline-none"
                    />
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-2 text-[10px]">
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="radio"
                            name="folderType"
                            checked={newFolderType === 'type'}
                            onChange={() => setNewFolderType('type')}
                          />
                          <span>{language === 'ar' ? 'تصنيف نوعي' : 'By Type'}</span>
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="radio"
                            name="folderType"
                            checked={newFolderType === 'project'}
                            onChange={() => setNewFolderType('project')}
                          />
                          <span>{language === 'ar' ? 'حسب المشروع' : 'By Project'}</span>
                        </label>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setIsCreatingFolder(false)}
                          className="px-2 py-0.5 text-slate-400 hover:text-white text-[10px]"
                        >
                          {language === 'ar' ? 'إلغاء' : 'Cancel'}
                        </button>
                        <button
                          type="button"
                          onClick={handleCreateFolder}
                          className="px-2 py-0.5 bg-sky-500 text-slate-950 rounded font-bold text-[10px]"
                        >
                          {language === 'ar' ? 'إنشاء' : 'Create'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Blueprint Type Dropdown (Especially for Manual Mode) */}
              <div>
                <label className="font-bold text-slate-300 block mb-1 text-xs flex items-center gap-1">
                  
                  <span>{language === 'ar' ? 'نوع وتصنيف المخطط' : 'Blueprint Category'}</span>
                </label>
                <select
                  value={blueprintType}
                  onChange={(e) => {
                    const val = e.target.value as LibraryBlueprintItem['blueprintType'];
                    setBlueprintType(val);
                    if (classificationMode === 'manual') {
                      if (val === 'sidewalks') setSbcCodeBasis('SBC 401 (البند 401.6.4)');
                      else if (val === 'electrical') setSbcCodeBasis('SBC 401 / SBC 1001');
                      else if (val === 'water_sewage') setSbcCodeBasis('SBC 701');
                      else if (val === 'roads') setSbcCodeBasis('SBC 401');
                      else if (val === 'structural') setSbcCodeBasis('SBC 304');
                      else if (val === 'architectural') setSbcCodeBasis('SBC 201');
                    }
                  }}
                  className="w-full bg-[#10192e] border border-slate-700 focus:border-amber-400 text-amber-200 rounded-xl px-3 py-2 text-xs focus:outline-none font-bold"
                >
                  <option value="sidewalks"> {language === 'ar' ? 'مخطط أرصفة وبردورات' : 'Sidewalks & Haunching'}</option>
                  <option value="electrical"> {language === 'ar' ? 'مخطط كهرباء وإنارة' : 'Electrical & Lighting'}</option>
                  <option value="water_sewage"> {language === 'ar' ? 'مخطط مياه ومناهل وصرف' : 'Water, Manholes & Drainage'}</option>
                  <option value="roads"> {language === 'ar' ? 'مخطط طرق وإسفلت' : 'Roads & Asphalt'}</option>
                  <option value="structural"> {language === 'ar' ? 'مخطط تسليح إنشائي' : 'Structural Reinforcement'}</option>
                  <option value="architectural"> {language === 'ar' ? 'مخطط معماري ومساقط' : 'Architectural Plan'}</option>
                  <option value="mep"> {language === 'ar' ? 'مخطط ميكانيكا وتكييف' : 'Mechanical & HVAC'}</option>
                  <option value="other"> {language === 'ar' ? 'مخطط تفصيلي معتمد آخر' : 'Other Engineering Drawing'}</option>
                </select>
              </div>
            </div>

            {/* Technical Codes & Sheet Number */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-bold text-slate-400 block mb-1 text-[11px]">
                  {language === 'ar' ? 'رقم اللوحة / الرمز' : 'Sheet Code'}
                </label>
                <input
                  type="text"
                  value={sheetCode}
                  onChange={(e) => setSheetCode(e.target.value)}
                  placeholder="e.g. C-102, S-04, E-201"
                  className="w-full bg-[#10192e] border border-slate-700 text-white rounded-xl px-2.5 py-1.5 text-xs font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-400 block mb-1 text-[11px]">
                  {language === 'ar' ? 'مرجع كود البناء السعودي' : 'SBC Code Basis'}
                </label>
                <input
                  type="text"
                  value={sbcCodeBasis}
                  onChange={(e) => setSbcCodeBasis(e.target.value)}
                  placeholder="e.g. SBC 401, SBC 304, SBC 701"
                  className="w-full bg-[#10192e] border border-slate-700 text-emerald-300 rounded-xl px-2.5 py-1.5 text-xs font-bold font-mono"
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="font-bold text-slate-400 block mb-1 text-[11px]">
                  {language === 'ar' ? 'المشروع المرتبط (اختياري)' : 'Project (Optional)'}
                </label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder={language === 'ar' ? 'اسم المشروع التابع له' : 'Project Name'}
                  className="w-full bg-[#10192e] border border-slate-700 text-white rounded-xl px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="font-bold text-slate-400 block mb-1 text-[11px]">
                {language === 'ar' ? 'ملاحظات واعتمادات إضافية للمخطط' : 'Additional Notes / Approvals'}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  language === 'ar'
                    ? 'أي اشتراطات خاصة باللوحة مثل: صب Haunching C20 بزاوية 45°، أو غطاء خرساني 40 مم...'
                    : 'Special notes or approval requirements...'
                }
                className="w-full bg-[#10192e] border border-slate-700 text-white rounded-xl px-3 py-1.5 text-xs focus:outline-none"
              />
            </div>

            {/* Bill of Quantities (BOQ) Interactive Section - ربط المخطط بجدول الكميات والمواصفات */}
            <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-b from-[#131c33] to-[#0c1322] overflow-hidden shadow-lg">
              <div
                className="px-4 py-3 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between cursor-pointer select-none"
                onClick={() => setIsBOQExpanded(!isBOQExpanded)}
              >
                <div className="flex items-center gap-2.5">
                  
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-white text-xs">
                        {language === 'ar' ? 'جدول حصر الكميات والمواصفات (BOQ) المقروء من المخطط' : 'Bill of Quantities (BOQ)'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                        {billOfQuantities.length} {language === 'ar' ? 'بنود معتمدة' : 'items'}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      {language === 'ar'
                        ? 'مربوط آلياً ببنود المخطط وفق كود البناء السعودي — متاح للتعديل والإضافة المباشرة'
                        : 'Linked automatically to blueprint items under SBC — fully editable'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="text-right hidden sm:block">
                    <span className="text-[10px] text-slate-400 block">{language === 'ar' ? 'إجمالي التقدير:' : 'Total Cost:'}</span>
                    <span className="text-xs font-black text-amber-300 font-mono">
                      {calculateTotalBOQCost().toLocaleString()} {language === 'ar' ? 'ر.س' : 'SAR'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAddBOQItem();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    
                    <span>{language === 'ar' ? 'إضافة بند' : 'Add Item'}</span>
                  </button>
                </div>
              </div>

              {isBOQExpanded && (
                <div className="p-3 space-y-2.5">
                  {billOfQuantities.length === 0 ? (
                    <div className="text-center py-6 text-slate-400 space-y-2">
                      
                      <p className="text-xs font-bold">
                        {language === 'ar' ? 'لم يتم توليد بنود كميات بعد' : 'No BOQ items added yet'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setBillOfQuantities(generateDefaultBOQForBlueprint(blueprintType))}
                        className="px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-400/30 font-bold text-xs cursor-pointer transition-colors"
                      >
                        {language === 'ar' ? 'توليد بنود كود البناء السعودي تلقائياً' : 'Generate SBC BOQ Items'}
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-800">
                      <table className="w-full text-right text-[11px] text-slate-200">
                        <thead className="bg-slate-900/90 text-slate-400 font-bold border-b border-slate-800 text-[10px]">
                          <tr>
                            <th className="p-2 w-12 text-center">#</th>
                            <th className="p-2 min-w-[200px]">{language === 'ar' ? 'بيان الأعمال والمواصفة الفنية' : 'Description'}</th>
                            <th className="p-2 w-20 text-center">{language === 'ar' ? 'الوحدة' : 'Unit'}</th>
                            <th className="p-2 w-20 text-center">{language === 'ar' ? 'الكمية' : 'Qty'}</th>
                            <th className="p-2 w-24 text-center">{language === 'ar' ? 'السعر (ر.س)' : 'Unit Price'}</th>
                            <th className="p-2 w-24 text-center">{language === 'ar' ? 'الإجمالي (ر.س)' : 'Total (SAR)'}</th>
                            <th className="p-2 w-24 text-center">{language === 'ar' ? 'المرجع' : 'Code'}</th>
                            <th className="p-2 w-10 text-center"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 bg-slate-950/40">
                          {billOfQuantities.map((item, idx) => (
                            <tr key={item.id || idx} className="hover:bg-slate-900/60 transition-colors">
                              <td className="p-1.5 text-center">
                                <input
                                  type="text"
                                  value={item.itemNumber}
                                  onChange={(e) => handleUpdateBOQItem(idx, 'itemNumber', e.target.value)}
                                  className="w-10 text-center bg-[#131d33] border border-slate-700/60 rounded px-1 py-0.5 text-amber-400 font-bold font-mono text-[10px]"
                                />
                              </td>
                              <td className="p-1.5">
                                <textarea
                                  rows={1}
                                  value={item.description}
                                  onChange={(e) => handleUpdateBOQItem(idx, 'description', e.target.value)}
                                  className="w-full bg-[#131d33] border border-slate-700/60 rounded px-2 py-1 text-white text-[11px] resize-none focus:outline-none focus:border-amber-400/50"
                                />
                              </td>
                              <td className="p-1.5 text-center">
                                <input
                                  type="text"
                                  value={item.unit}
                                  onChange={(e) => handleUpdateBOQItem(idx, 'unit', e.target.value)}
                                  className="w-16 text-center bg-[#131d33] border border-slate-700/60 rounded px-1 py-0.5 text-slate-300 text-[10px]"
                                />
                              </td>
                              <td className="p-1.5 text-center">
                                <input
                                  type="number"
                                  value={item.quantity}
                                  onChange={(e) => handleUpdateBOQItem(idx, 'quantity', e.target.value)}
                                  className="w-16 text-center bg-[#131d33] border border-slate-700/60 rounded px-1 py-0.5 text-emerald-300 font-bold font-mono text-[11px]"
                                />
                              </td>
                              <td className="p-1.5 text-center">
                                <input
                                  type="number"
                                  value={item.unitPrice || 0}
                                  onChange={(e) => handleUpdateBOQItem(idx, 'unitPrice', e.target.value)}
                                  className="w-20 text-center bg-[#131d33] border border-slate-700/60 rounded px-1 py-0.5 text-sky-300 font-bold font-mono text-[11px]"
                                />
                              </td>
                              <td className="p-1.5 text-center font-mono font-bold text-amber-300 text-[11px]">
                                {(Number(item.totalPrice) || 0).toLocaleString()}
                              </td>
                              <td className="p-1.5 text-center">
                                <input
                                  type="text"
                                  value={item.sbcCode || ''}
                                  onChange={(e) => handleUpdateBOQItem(idx, 'sbcCode', e.target.value)}
                                  placeholder="SBC"
                                  className="w-20 text-center bg-[#131d33] border border-slate-700/60 rounded px-1 py-0.5 text-emerald-400 text-[10px] font-mono"
                                />
                              </td>
                              <td className="p-1.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteBOQItem(idx)}
                                  className="p-1 text-slate-500 hover:text-rose-400 rounded transition-colors"
                                  title={language === 'ar' ? 'حذف البند' : 'Delete'}
                                >
                                  <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Summary Bar */}
                  {billOfQuantities.length > 0 && (
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-xs">
                      <span className="text-slate-400 font-bold">
                        {language === 'ar'
                          ? `إجمالي بنود الحصر التقديري (${billOfQuantities.length} بند):`
                          : `Total BOQ (${billOfQuantities.length} items):`}
                      </span>
                      <div className="flex items-center gap-1.5 font-black text-sm text-amber-300 font-mono">
                        <span>{calculateTotalBOQCost().toLocaleString()}</span>
                        <span className="text-xs text-amber-400/80">{language === 'ar' ? 'ريال سعودي' : 'SAR'}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-[#090e1a] border-t border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-colors cursor-pointer"
          >
            {language === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || !fileDataUrl || !blueprintName.trim()}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-black text-xs shadow-lg shadow-sky-500/20 transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-95"
            >
              {isSaving ? (
                <>
                  
                  <span>{language === 'ar' ? 'جاري الحفظ الدائم في المكتبة...' : 'Saving to Library...'}</span>
                </>
              ) : (
                <>
                  
                  <span>{language === 'ar' ? 'حفظ المخطط في المكتبة واعتماده للأبد' : 'Save Blueprint to Library'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
