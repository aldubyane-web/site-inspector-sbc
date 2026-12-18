/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Blueprint Library View (مكتبة المخططات الهندسية)
 * Permanent storage, folder management, categorization, AI auto-classification & selection
 */

import React, { useState, useEffect } from 'react';

import {
  LibraryBlueprintFolder,
  LibraryBlueprintItem,
} from '../types';
import {
  getBlueprintFolders,
  getAllLibraryBlueprints,
  saveBlueprintFolder,
  deleteBlueprintFolder,
  deleteLibraryBlueprint,
  initializeDefaultSeedData,
  getCategoryLabel,
} from '../services/blueprintLibraryStorage';
import { UploadBlueprintModal } from './UploadBlueprintModal';
import { useI18n } from '../i18n';

interface BlueprintLibraryViewProps {
  onSelectBlueprintForInspection?: (blueprint: LibraryBlueprintItem) => void;
  onSelectForInspection?: (blueprint: LibraryBlueprintItem) => void;
  onNavigateToInspection?: () => void;
  onBackToInspection?: () => void;
}

export const BlueprintLibraryView: React.FC<BlueprintLibraryViewProps> = ({
  onSelectBlueprintForInspection,
  onSelectForInspection,
  onNavigateToInspection,
  onBackToInspection,
}) => {
  const handleSelectForInspection = onSelectForInspection || onSelectBlueprintForInspection;
  const handleBackToInspection = onBackToInspection || onNavigateToInspection;
  const { language, dir } = useI18n();

  // State
  const [folders, setFolders] = useState<LibraryBlueprintFolder[]>([]);
  const [blueprints, setBlueprints] = useState<LibraryBlueprintItem[]>([]);
  const [activeFolderId, setActiveFolderId] = useState<string>('all');
  const [activeTypeFilter, setActiveTypeFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Modals
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [previewBlueprint, setPreviewBlueprint] = useState<LibraryBlueprintItem | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  // Folder creation modal
  const [isCreateFolderModalOpen, setIsCreateFolderModalOpen] = useState<boolean>(false);
  const [newFolderName, setNewFolderName] = useState<string>('');
  const [newFolderCategory, setNewFolderCategory] = useState<'project' | 'type' | 'custom'>('project');
  const [newFolderDescription, setNewFolderDescription] = useState<string>('');
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'danger' | 'neutral';
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState<boolean>(false);

  // Load data
  const loadData = async () => {
    setIsLoading(true);
    try {
      const [folderList, bpList] = await Promise.all([
        getBlueprintFolders(),
        getAllLibraryBlueprints(),
      ]);
      setFolders(folderList);
      setBlueprints(bpList);
    } catch (err) {
      console.error('Failed to load blueprint library data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtered blueprints
  const filteredBlueprints = blueprints.filter((bp) => {
    const matchesFolder = activeFolderId === 'all' || bp.folderId === activeFolderId;
    const matchesType = activeTypeFilter === 'all' || bp.blueprintType === activeTypeFilter;
    const matchesSearch =
      !searchQuery.trim() ||
      bp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (bp.blueprintTypeLabel && bp.blueprintTypeLabel.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (bp.sheetCode && bp.sheetCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (bp.sbcCodeBasis && bp.sbcCodeBasis.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (bp.projectName && bp.projectName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (bp.notes && bp.notes.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesFolder && matchesType && matchesSearch;
  });

  // Folder actions
  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    const newFolder: LibraryBlueprintFolder = {
      id: `folder-${Date.now()}`,
      name: newFolderName.trim(),
      categoryType: newFolderCategory,
      color: newFolderCategory === 'project' ? '#10b981' : '#38bdf8',
      icon: newFolderCategory === 'project' ? 'Building2' : 'Layers',
      description: newFolderDescription.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    await saveBlueprintFolder(newFolder);
    setFolders((prev) => [...prev, newFolder]);
    setActiveFolderId(newFolder.id);
    setIsCreateFolderModalOpen(false);
    setNewFolderName('');
    setNewFolderDescription('');
  };

  const handleDeleteFolder = async (folderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const folder = folders.find((f) => f.id === folderId);
    setPendingConfirm({
      title: language === 'ar' ? 'تأكيد حذف المجلد' : 'Confirm Folder Deletion',
      message:
        language === 'ar'
          ? `هل أنت متأكد من حذف المجلد «${folder?.name}»؟ سيتم نقل مخططاته للمجلد الرئيسي.`
          : `Are you sure you want to delete folder "${folder?.name}"?`,
      confirmLabel: language === 'ar' ? 'حذف المجلد' : 'Delete Folder',
      tone: 'danger',
      onConfirm: async () => {
        await deleteBlueprintFolder(folderId);
        setFolders((prev) => prev.filter((f) => f.id !== folderId));
        if (activeFolderId === folderId) setActiveFolderId('all');
        await loadData();
      },
    });
  };

  // Blueprint actions
  const handleDeleteBlueprint = async (bpId: string, bpName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPendingConfirm({
      title: language === 'ar' ? 'تأكيد حذف المخطط' : 'Confirm Blueprint Deletion',
      message:
        language === 'ar'
          ? `هل أنت متأكد من حذف المخطط «${bpName}» من المكتبة بشكل نهائي؟`
          : `Are you sure you want to permanently delete blueprint "${bpName}"?`,
      confirmLabel: language === 'ar' ? 'حذف نهائي' : 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        await deleteLibraryBlueprint(bpId);
        setBlueprints((prev) => prev.filter((b) => b.id !== bpId));
        if (previewBlueprint?.id === bpId) setPreviewBlueprint(null);
      },
    });
  };

  const handleDownloadBlueprint = (bp: LibraryBlueprintItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const a = document.createElement('a');
    a.href = bp.fileDataUrl;
    a.download = bp.fileName || `${bp.name}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSelectAndInspect = (bp: LibraryBlueprintItem) => {
    if (handleSelectForInspection) {
      handleSelectForInspection(bp);
    }
    if (handleBackToInspection) {
      handleBackToInspection();
    }
  };

  // Helper type badge
  const getTypeBadge = (type: string, label: string) => {
    let colorClass = 'bg-slate-700/50 text-slate-300 border-slate-600';
    if (type === 'sidewalks') colorClass = 'bg-sky-500/15 text-sky-300 border-sky-500/40';
    if (type === 'electrical') colorClass = 'bg-amber-500/15 text-amber-300 border-amber-500/40';
    if (type === 'water_sewage') colorClass = 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40';
    if (type === 'roads') colorClass = 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
    if (type === 'structural') colorClass = 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40';
    if (type === 'architectural') colorClass = 'bg-purple-500/15 text-purple-300 border-purple-500/40';

    return (
      <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${colorClass}`}>
        {label}
      </span>
    );
  };

  return (
    <div dir={dir} className="max-w-7xl mx-auto space-y-6 pb-12 animate-in fade-in duration-200">
      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-[#09152b] via-[#0d2242] to-[#0a1830] border border-sky-500/30 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-72 h-72 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-white">
                  {language === 'ar' ? 'مكتبة المخططات الهندسية المعتمدة' : 'Approved Blueprint Library'}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/30 text-xs font-black font-mono">
                  {language === 'ar' ? 'حفظ دائم للأبد' : 'Permanent Storage'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
                {language === 'ar'
                  ? 'ارفع المخطط مرة واحدة فقط ← يُحفظ في المكتبة للأبد ← واختَره بضغطة زر في أي تقرير فحص لاحق دون إعادة رفع'
                  : 'Upload blueprint once, save forever, and select with one click in any future inspection report.'}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap self-stretch sm:self-auto">
            <button
              onClick={() => setIsCreateFolderModalOpen(true)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-md"
            >
              
              <span>{language === 'ar' ? 'إنشاء مجلد جديد' : 'New Folder'}</span>
            </button>

            <button
              onClick={() => setIsUploadModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-black text-xs flex items-center gap-2 shadow-lg shadow-sky-500/25 transition-all cursor-pointer hover:scale-[1.02] active:scale-95"
            >
              
              <span>{language === 'ar' ? 'رفع مخطط جديد' : '+ Upload Blueprint'}</span>
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 mt-5 border-t border-sky-500/20 text-xs">
          <div className="bg-slate-900/60 rounded-xl p-2.5 border border-slate-800 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center font-bold">
              {blueprints.length}
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">{language === 'ar' ? 'إجمالي المخططات' : 'Total Blueprints'}</span>
              <span className="font-bold text-white text-xs">{language === 'ar' ? 'مخططات معتمدة' : 'Approved Sheets'}</span>
            </div>
          </div>

          <div className="bg-slate-900/60 rounded-xl p-2.5 border border-slate-800 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
              {folders.length}
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">{language === 'ar' ? 'المجلدات والمشاريع' : 'Folders & Projects'}</span>
              <span className="font-bold text-white text-xs">{language === 'ar' ? 'تصنيفات منظمة' : 'Organized Folders'}</span>
            </div>
          </div>

          <div className="bg-slate-900/60 rounded-xl p-2.5 border border-slate-800 flex items-center gap-3">
            
            <div>
              <span className="text-slate-400 block text-[11px]">{language === 'ar' ? 'التصنيف الذكي' : 'AI Classification'}</span>
              <span className="font-bold text-white text-xs">{language === 'ar' ? 'قراءة آلية ويدوية' : 'AI & Manual Mode'}</span>
            </div>
          </div>

          <div className="bg-slate-900/60 rounded-xl p-2.5 border border-slate-800 flex items-center gap-3">
            
            <div>
              <span className="text-slate-400 block text-[11px]">{language === 'ar' ? 'كود البناء السعودي' : 'Saudi Building Code'}</span>
              <span className="font-bold text-white text-xs">SBC 401 / 304 / 701</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Layout: Left Folders Sidebar + Right Blueprints Gallery */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Sidebar: Folders & Projects Navigation */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-[#0b1324] border border-slate-800 rounded-2xl p-4 shadow-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-black text-xs text-sky-400 flex items-center gap-1.5">
                
                <span>{language === 'ar' ? 'المجلدات والتصنيفات' : 'Folders & Categories'}</span>
              </span>
              <button
                onClick={() => setIsCreateFolderModalOpen(true)}
                className="text-[11px] text-sky-400 hover:text-sky-300 font-bold flex items-center gap-0.5 cursor-pointer"
              >
                
                <span>{language === 'ar' ? 'إضافة' : 'Add'}</span>
              </button>
            </div>

            {/* Folder list */}
            <div className="space-y-1 text-xs">
              {/* All Folder Button */}
              <button
                onClick={() => setActiveFolderId('all')}
                className={`w-full p-2.5 rounded-xl text-right sm:text-start flex items-center justify-between transition-colors cursor-pointer ${
                  activeFolderId === 'all'
                    ? 'bg-sky-500/15 border border-sky-500/40 text-sky-300 font-bold'
                    : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-2">
                  
                  <span>{language === 'ar' ? 'جميع المخططات' : 'All Blueprints'}</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-mono font-bold">
                  {blueprints.length}
                </span>
              </button>

              {/* Individual Folders */}
              {folders.map((folder) => {
                const count = blueprints.filter((b) => b.folderId === folder.id).length;
                const isActive = activeFolderId === folder.id;
                return (
                  <div
                    key={folder.id}
                    onClick={() => setActiveFolderId(folder.id)}
                    className={`group w-full p-2.5 rounded-xl text-right sm:text-start flex items-center justify-between transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-sky-500/15 border border-sky-500/40 text-sky-300 font-bold'
                        : 'text-slate-300 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 overflow-hidden flex-1">
                      
                      <span className="truncate text-xs">{folder.name}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-400 text-[10px] font-mono">
                        {count}
                      </span>
                      {folder.categoryType === 'custom' && (
                        <button
                          onClick={(e) => handleDeleteFolder(folder.id, e)}
                          className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-rose-400 transition-opacity"
                          title={language === 'ar' ? 'حذف المجلد' : 'Delete folder'}
                        >
                          <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Help Card */}
          <div className="bg-[#091222] border border-sky-500/20 rounded-2xl p-4 text-xs space-y-2 text-slate-300">
            <div className="flex items-center gap-1.5 text-sky-400 font-bold">
              
              <span>{language === 'ar' ? 'كيف تعمل المكتبة؟' : 'How it works'}</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              {language === 'ar'
                ? '1. ارفع مخططات المشروع مرة واحدة.\n2. اختر التسمية التلقائية بالذكاء الاصطناعي أو اليدوية.\n3. عند إعداد أي تقرير فحص، اضغط على السهم بجانب خانة المخطط لاختياره فوراً دون إعادة رفعه.'
                : 'Upload once, select anytime from dropdown.'}
            </p>
          </div>
        </div>

        {/* Gallery / Content Area: Search, Category Filters, Blueprints Grid */}
        <div className="lg:col-span-3 space-y-4">
          {/* Controls Bar: Search & Category Tabs */}
          <div className="bg-[#0b1324] border border-slate-800 rounded-2xl p-4 shadow-lg space-y-3">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              {/* Search Bar */}
              <div className="relative w-full sm:max-w-md">
                
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    language === 'ar'
                      ? 'ابحث باسم المخطط، اللوحة، أو كود SBC...'
                      : 'Search by blueprint name, sheet code, or SBC...'
                  }
                  className="w-full bg-[#10192e] border border-slate-700 focus:border-sky-400 text-white rounded-xl px-9 py-2 text-xs focus:outline-none placeholder:text-slate-500"
                />
              </div>

              {/* Reset seed data button */}
              <button
                onClick={() => {
                  setPendingConfirm({
                    title: language === 'ar' ? 'استعادة المخططات النموذجية' : 'Restore Seed Blueprints',
                    message:
                      language === 'ar'
                        ? 'هل تود إعادة تعيين وتنزيل المخططات النموذجية المعتمدة مجدداً؟'
                        : 'Reset and restore default standard blueprints?',
                    confirmLabel: language === 'ar' ? 'نعم، استعادة' : 'Restore',
                    tone: 'neutral',
                    onConfirm: async () => {
                      await initializeDefaultSeedData();
                      await loadData();
                    },
                  });
                }}
                className="text-[11px] text-slate-400 hover:text-sky-300 flex items-center gap-1.5 font-bold cursor-pointer self-end sm:self-auto min-h-[36px] px-2 rounded-lg transition-all duration-150 ease-out active:scale-[0.97]"
              >
                
                <span>{language === 'ar' ? 'استعادة المخططات النموذجية' : 'Restore Seed Blueprints'}</span>
              </button>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs pt-1 border-t border-slate-800">
              <button
                onClick={() => setActiveTypeFilter('all')}
                className={`px-3 py-1.5 min-h-[38px] rounded-xl font-bold shrink-0 inline-flex items-center gap-1.5 transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer ${
                  activeTypeFilter === 'all'
                    ? 'bg-sky-500 text-slate-950 shadow-md font-black'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                
                <span>{language === 'ar' ? 'جميع الأنواع' : 'All Types'} ({blueprints.length})</span>
              </button>
              <button
                onClick={() => setActiveTypeFilter('sidewalks')}
                className={`px-3 py-1.5 min-h-[38px] rounded-xl font-bold shrink-0 inline-flex items-center gap-1.5 transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer ${
                  activeTypeFilter === 'sidewalks'
                    ? 'bg-sky-500 text-slate-950 shadow-md font-black'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                
                <span>{language === 'ar' ? 'مخططات أرصفة وبردورات' : 'Sidewalks'}</span>
              </button>
              <button
                onClick={() => setActiveTypeFilter('electrical')}
                className={`px-3 py-1.5 min-h-[38px] rounded-xl font-bold shrink-0 inline-flex items-center gap-1.5 transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer ${
                  activeTypeFilter === 'electrical'
                    ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                
                <span>{language === 'ar' ? 'مخططات كهرباء وإنارة' : 'Electrical'}</span>
              </button>
              <button
                onClick={() => setActiveTypeFilter('water_sewage')}
                className={`px-3 py-1.5 min-h-[38px] rounded-xl font-bold shrink-0 inline-flex items-center gap-1.5 transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer ${
                  activeTypeFilter === 'water_sewage'
                    ? 'bg-cyan-500 text-slate-950 shadow-md font-black'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                
                <span>{language === 'ar' ? 'مخططات مياه ومناهل' : 'Water & Manholes'}</span>
              </button>
              <button
                onClick={() => setActiveTypeFilter('roads')}
                className={`px-3 py-1.5 min-h-[38px] rounded-xl font-bold shrink-0 inline-flex items-center gap-1.5 transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer ${
                  activeTypeFilter === 'roads'
                    ? 'bg-emerald-500 text-slate-950 shadow-md font-black'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                
                <span>{language === 'ar' ? 'مخططات طرق وإسفلت' : 'Roads'}</span>
              </button>
              <button
                onClick={() => setActiveTypeFilter('structural')}
                className={`px-3 py-1.5 min-h-[38px] rounded-xl font-bold shrink-0 inline-flex items-center gap-1.5 transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer ${
                  activeTypeFilter === 'structural'
                    ? 'bg-indigo-500 text-slate-950 shadow-md font-black'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                
                <span>{language === 'ar' ? 'مخططات تسليح إنشائي' : 'Structural'}</span>
              </button>
            </div>
          </div>

          {/* Blueprints Grid */}
          {filteredBlueprints.length === 0 ? (
            <div className="bg-[#0b1324] border border-slate-800 rounded-3xl p-12 text-center space-y-4">
              
              <div className="space-y-1">
                <h3 className="font-black text-white text-base">
                  {language === 'ar' ? 'لا توجد مخططات مطابقة في هذا المجلد' : 'No Blueprints Found'}
                </h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  {language === 'ar'
                    ? 'يمكنك رفع وحفظ مخطط جديد في هذا المجلد وتسميته آلياً بالذكاء الاصطناعي أو يدوياً.'
                    : 'You can upload a new blueprint to this folder.'}
                </p>
              </div>
              <button
                onClick={() => setIsUploadModalOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs inline-flex items-center gap-2 shadow-lg cursor-pointer"
              >
                
                <span>{language === 'ar' ? 'رفع مخطط جديد الآن' : 'Upload Blueprint Now'}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredBlueprints.map((bp) => {
                const folder = folders.find((f) => f.id === bp.folderId);
                return (
                  <div
                    key={bp.id}
                    className="bg-[#0b1324] border border-slate-800 hover:border-sky-500/50 rounded-2xl overflow-hidden shadow-lg hover:shadow-sky-950/30 transition-all flex flex-col group"
                  >
                    {/* Thumbnail Image Header */}
                    <div
                      onClick={() => {
                        setPreviewBlueprint(bp);
                        setZoomLevel(1);
                      }}
                      className="h-44 bg-slate-950 border-b border-slate-800 relative cursor-pointer overflow-hidden flex items-center justify-center group/thumb"
                    >
                      {bp.fileDataUrl ? (
                        <img
                          src={bp.fileDataUrl}
                          alt={bp.name}
                          className="w-full h-full object-contain p-2 group-hover/thumb:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="text-slate-500 flex flex-col items-center gap-1">
                          
                          <span className="text-xs font-mono">{bp.fileName}</span>
                        </div>
                      )}

                      {/* Hover Overlay Zoom Button */}
                      <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <span className="px-3 py-1.5 rounded-xl bg-sky-500 text-slate-950 font-black text-xs flex items-center gap-1 shadow-lg">
                          
                          <span>{language === 'ar' ? 'معاينة وتكبير' : 'Preview'}</span>
                        </span>
                      </div>

                      {/* Classification badge top right */}
                      <div className="absolute top-2.5 right-2.5 rtl:right-2.5 ltr:left-2.5 flex items-center gap-1.5">
                        {bp.classificationMethod === 'ai_auto' ? (
                          <span className="px-2 py-0.5 rounded-md bg-sky-950/90 text-sky-300 border border-sky-400/50 font-black text-[10px] flex items-center gap-1 shadow-md">
                            
                            <span>{language === 'ar' ? 'تصنيف آلي بالذكاء' : 'AI Classified'}</span>
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-amber-950/90 text-amber-300 border border-amber-400/50 font-black text-[10px] flex items-center gap-1 shadow-md">
                            
                            <span>{language === 'ar' ? 'تسمية يدوية' : 'Manual'}</span>
                          </span>
                        )}
                      </div>

                      {/* Sheet Code Badge top left */}
                      {bp.sheetCode && (
                        <div className="absolute top-2.5 left-2.5 rtl:left-2.5 ltr:right-2.5">
                          <span className="px-2 py-0.5 rounded bg-slate-900/90 text-slate-200 border border-slate-700 font-mono text-[10px] font-bold">
                            {bp.sheetCode}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Card Content Body */}
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          {getTypeBadge(bp.blueprintType, bp.blueprintTypeLabel)}
                          {folder && (
                            <span className="text-[10px] text-slate-400 flex items-center gap-1">
                              
                              <span className="truncate max-w-[120px]">{folder.name}</span>
                            </span>
                          )}
                        </div>

                        <h3 className="font-black text-sm text-white line-clamp-2 leading-snug">
                          {bp.name}
                        </h3>

                        {bp.sbcCodeBasis && (
                          <div className="flex items-center gap-1 text-[11px] text-emerald-400 font-mono font-bold">
                            
                            <span>{bp.sbcCodeBasis}</span>
                          </div>
                        )}

                        {bp.notes && (
                          <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                            {bp.notes}
                          </p>
                        )}
                      </div>

                      {/* Card Footer Actions */}
                      <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        {/* Quick Inspect Button */}
                        <button
                          type="button"
                          onClick={() => handleSelectAndInspect(bp)}
                          className="flex-1 py-1.5 px-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer hover:scale-[1.01]"
                          title={language === 'ar' ? 'استخدام هذا المخطط مباشرة في الفحص والمطابقة الحالية' : 'Use this blueprint in active inspection'}
                        >
                          
                          <span>{language === 'ar' ? 'استخدام في الفحص' : 'Use in Report'}</span>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => handleDownloadBlueprint(bp, e)}
                            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                            title={language === 'ar' ? 'تحميل الملف الأصلي' : 'Download file'}
                          >
                            <span className="text-[11px] font-bold">{language === "ar" ? "تحميل" : "Save"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => handleDeleteBlueprint(bp.id, bp.name, e)}
                            className="p-2 rounded-lg bg-slate-800 hover:bg-rose-950 hover:text-rose-400 text-slate-400 transition-colors cursor-pointer"
                            title={language === 'ar' ? 'حذف من المكتبة' : 'Delete blueprint'}
                          >
                            <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Lightbox Modal for Blueprint High-Res Preview */}
      {previewBlueprint && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex flex-col p-4 sm:p-6"
          onClick={() => setPreviewBlueprint(null)}
        >
          {/* Lightbox Header */}
          <div
            className="flex items-center justify-between pb-3 border-b border-slate-800 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              
              <div>
                <h3 className="text-base font-black text-white">{previewBlueprint.name}</h3>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="font-mono text-sky-300 font-bold">{previewBlueprint.sheetCode || 'DWG'}</span>
                  <span>•</span>
                  <span className="text-emerald-400">{previewBlueprint.sbcCodeBasis}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Zoom Controls */}
              <button
                onClick={() => setZoomLevel((z) => Math.max(0.5, z - 0.25))}
                className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
                title="Zoom Out"
              >
                <span className="text-sm leading-none font-bold">−</span>
              </button>
              <span className="text-xs font-mono text-slate-400 px-1">{Math.round(zoomLevel * 100)}%</span>
              <button
                onClick={() => setZoomLevel((z) => Math.min(3, z + 0.25))}
                className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
                title="Zoom In"
              >
                <span className="text-sm leading-none font-bold">+</span>
              </button>

              <button
                onClick={() => handleSelectAndInspect(previewBlueprint)}
                className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md"
              >
                
                <span>{language === 'ar' ? 'اعتماد للفحص الحالي' : 'Use in Inspection'}</span>
              </button>

              <button
                onClick={() => setPreviewBlueprint(null)}
                className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white"
              >
                <span className="text-base leading-none font-bold">×</span>
              </button>
            </div>
          </div>

          {/* Lightbox Body with Zoomable Image */}
          <div
            className="flex-1 overflow-auto flex items-center justify-center p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{ transform: `scale(${zoomLevel})`, transition: 'transform 0.15s ease' }}
              className="max-w-full max-h-full flex items-center justify-center"
            >
              <img
                src={previewBlueprint.fileDataUrl}
                alt={previewBlueprint.name}
                className="rounded-xl shadow-2xl border border-sky-500/30 object-contain max-h-[78vh]"
              />
            </div>
          </div>
        </div>
      )}

      {/* Upload Blueprint Modal */}
      <UploadBlueprintModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        initialFolderId={activeFolderId !== 'all' ? activeFolderId : undefined}
        onBlueprintSaved={(newBp) => {
          setBlueprints((prev) => [newBp, ...prev.filter((b) => b.id !== newBp.id)]);
        }}
      />

      {/* Create Folder Modal */}
      {isCreateFolderModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          onClick={() => setIsCreateFolderModalOpen(false)}
        >
          <div
            className="bg-[#0b1222] border border-sky-500/40 w-full max-w-md rounded-2xl p-5 shadow-2xl space-y-4 text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-black text-sm text-white flex items-center gap-2">
                
                <span>{language === 'ar' ? 'إنشاء مجلد تصنيف جديد' : 'Create New Folder'}</span>
              </h3>
              <button
                onClick={() => setIsCreateFolderModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <span className="text-base leading-none font-bold">×</span>
              </button>
            </div>

            <form onSubmit={handleCreateFolder} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-300 block mb-1">
                  {language === 'ar' ? 'اسم المجلد / المشروع' : 'Folder / Project Name'}
                </label>
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder={language === 'ar' ? 'مثال: مشاريع تطوير محاور الطرق أو مشروع مطار المدينة' : 'e.g. Road Projects'}
                  className="w-full bg-[#10192e] border border-slate-700 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-sky-400 font-bold"
                  autoFocus
                />
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">
                  {language === 'ar' ? 'نوع التصنيف' : 'Category Basis'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="p-2.5 rounded-xl border border-slate-700 bg-slate-900 cursor-pointer flex items-center gap-2">
                    <input
                      type="radio"
                      name="catType"
                      checked={newFolderCategory === 'project'}
                      onChange={() => setNewFolderCategory('project')}
                    />
                    <span className="font-bold flex items-center gap-1.5">
                      
                      <span>{language === 'ar' ? 'حسب المشروع' : 'By Project'}</span>
                    </span>
                  </label>
                  <label className="p-2.5 rounded-xl border border-slate-700 bg-slate-900 cursor-pointer flex items-center gap-2">
                    <input
                      type="radio"
                      name="catType"
                      checked={newFolderCategory === 'type'}
                      onChange={() => setNewFolderCategory('type')}
                    />
                    <span className="font-bold flex items-center gap-1.5">
                      
                      <span>{language === 'ar' ? 'حسب نوع الأعمال' : 'By Engineering Type'}</span>
                    </span>
                  </label>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-400 block mb-1">
                  {language === 'ar' ? 'وصف المجلد (اختياري)' : 'Description (Optional)'}
                </label>
                <input
                  type="text"
                  value={newFolderDescription}
                  onChange={(e) => setNewFolderDescription(e.target.value)}
                  placeholder={language === 'ar' ? 'ملاحظات أو مواصفات خاصة بالمجلد...' : 'Notes...'}
                  className="w-full bg-[#10192e] border border-slate-700 text-white rounded-xl px-3 py-1.5 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateFolderModalOpen(false)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-300 font-bold"
                >
                  {language === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={!newFolderName.trim()}
                  className="px-4 py-1.5 rounded-xl bg-sky-500 text-slate-950 font-black disabled:opacity-50"
                >
                  {language === 'ar' ? 'حفظ المجلد' : 'Create Folder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* In-App Confirmation Dialog Modal (Replaces window.confirm) */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !isConfirmBusy && setPendingConfirm(null)}
        >
          <div
            className="bg-[#0b1222] border border-slate-700 w-full max-w-md rounded-2xl p-5 shadow-2xl space-y-4 text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              
              <div className="space-y-1 flex-1">
                <h3 className="font-black text-sm text-white">{pendingConfirm.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{pendingConfirm.message}</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                disabled={isConfirmBusy}
                onClick={() => setPendingConfirm(null)}
                className="px-3.5 py-2 min-h-[38px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer disabled:opacity-50"
              >
                {language === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isConfirmBusy}
                onClick={async () => {
                  setIsConfirmBusy(true);
                  try {
                    await pendingConfirm.onConfirm();
                    setPendingConfirm(null);
                  } finally {
                    setIsConfirmBusy(false);
                  }
                }}
                className={`px-4 py-2 min-h-[38px] rounded-xl text-xs font-black transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer flex items-center gap-1.5 disabled:opacity-50 ${
                  pendingConfirm.tone === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                }`}
              >
                
                <span>{pendingConfirm.confirmLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
