/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Blueprint Dropdown Picker Component
 * Requirement:
 * ⬇️ ثالثاً: قائمة منسدلة لاختيار المخطط
 * عند إعداد أي تقرير جديد: يكون بجانب خانة المخطط سهم ⬇️ للقائمة المنسدلة
 * عند الضغط عليه تظهر جميع المخططات المحفوظة مسبقاً بأسمائها
 * بمجرد النقر على اسم أي مخطط ← يُحمّل تلقائياً في الخانة مباشرة
 * في أسفل القائمة خيار: «➕ رفع مخطط جديد» ليُضاف للقائمة ويبقى متاحاً في المستقبل
 */

import React, { useState, useEffect, useRef } from 'react';

import { LibraryBlueprintItem, LibraryBlueprintFolder } from '../types';
import {
  getAllLibraryBlueprints,
  getBlueprintFolders,
} from '../services/blueprintLibraryStorage';
import { UploadBlueprintModal } from './UploadBlueprintModal';
import { useI18n } from '../i18n';

interface BlueprintDropdownPickerProps {
  selectedBlueprintId?: string | null;
  selectedBlueprintName?: string | null;
  onSelectBlueprint: (blueprint: LibraryBlueprintItem) => void;
  className?: string;
  size?: 'normal' | 'compact' | 'large';
  showLabel?: boolean;
}

export const BlueprintDropdownPicker: React.FC<BlueprintDropdownPickerProps> = ({
  selectedBlueprintId,
  selectedBlueprintName,
  onSelectBlueprint,
  className = '',
  size = 'normal',
  showLabel = true,
}) => {
  const { language, dir } = useI18n();
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [blueprints, setBlueprints] = useState<LibraryBlueprintItem[]>([]);
  const [folders, setFolders] = useState<LibraryBlueprintFolder[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch blueprints and folders
  const loadData = async () => {
    try {
      const [items, folderList] = await Promise.all([
        getAllLibraryBlueprints(),
        getBlueprintFolders(),
      ]);
      setBlueprints(items);
      setFolders(folderList);
    } catch (err) {
      console.warn('Failed to load blueprints for dropdown:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Find active blueprint details if any
  const currentBlueprint = blueprints.find((b) => b.id === selectedBlueprintId);

  // Filter blueprints
  const filteredBlueprints = blueprints.filter((b) => {
    const matchesSearch =
      b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.blueprintTypeLabel && b.blueprintTypeLabel.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (b.sheetCode && b.sheetCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (b.projectName && b.projectName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (b.sbcCodeBasis && b.sbcCodeBasis.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesType =
      selectedTypeFilter === 'all' ||
      b.blueprintType === selectedTypeFilter;

    return matchesSearch && matchesType;
  });

  const handleSelect = (blueprint: LibraryBlueprintItem) => {
    onSelectBlueprint(blueprint);
    setIsOpen(false);
  };

  const handleNewBlueprintUploaded = (newBlueprint: LibraryBlueprintItem) => {
    setBlueprints((prev) => [newBlueprint, ...prev.filter((b) => b.id !== newBlueprint.id)]);
    onSelectBlueprint(newBlueprint);
    setIsUploadModalOpen(false);
    setIsOpen(false);
  };

  // Helper badge color
  const getTypeColor = (type: string) => {
    switch (type) {
      case 'sidewalks':
        return 'bg-sky-500/20 text-sky-300 border-sky-500/40';
      case 'electrical':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      case 'water_sewage':
        return 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40';
      case 'roads':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      case 'structural':
        return 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40';
      default:
        return 'bg-slate-700/50 text-slate-300 border-slate-600';
    }
  };

  return (
    <div dir={dir} ref={dropdownRef} className={`relative inline-block ${className}`}>
      {showLabel && (
        <div className="flex items-center justify-between mb-1">
          <label className="text-xs font-black text-sky-400 flex items-center gap-1">
            
            <span>{language === 'ar' ? 'المخطط الهندسي المعتمد (من المكتبة)' : 'Approved Blueprint Reference'}</span>
          </label>
          <span className="text-[10px] text-slate-400 font-mono">
            {blueprints.length} {language === 'ar' ? 'مخطط محفوظ' : 'saved'}
          </span>
        </div>
      )}

      {/* Main Trigger Companion with the Explicit Down Arrow Button ⬇️ */}
      <div className="flex items-stretch rounded-xl border border-sky-500/40 bg-[#091224] hover:border-sky-400 transition-all shadow-md overflow-hidden">
        {/* Clickable Area showing current selection */}
        <button
          type="button"
          onClick={() => {
            loadData();
            setIsOpen(!isOpen);
          }}
          className="flex-1 flex items-center gap-2 px-3 py-2 text-right sm:text-start overflow-hidden cursor-pointer hover:bg-sky-950/30 transition-colors"
        >
          {/* Thumbnail / Icon */}
          <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0 overflow-hidden">
            {currentBlueprint?.fileDataUrl ? (
              <img
                src={currentBlueprint.fileDataUrl}
                alt="BP"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-[10px] font-mono font-bold text-slate-400">BP</span>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <span className="font-black text-xs text-white truncate block">
              {currentBlueprint?.name || selectedBlueprintName || (language === 'ar' ? 'اختر مخططاً من المكتبة...' : 'Select blueprint...')}
            </span>
            <div className="flex items-center gap-1.5 text-[10px]">
              {currentBlueprint ? (
                <>
                  <span className={`px-1.5 py-0.2 rounded border text-[9.5px] font-bold ${getTypeColor(currentBlueprint.blueprintType)}`}>
                    {currentBlueprint.blueprintTypeLabel}
                  </span>
                  {currentBlueprint.sheetCode && (
                    <span className="text-slate-400 font-mono font-bold">
                      {currentBlueprint.sheetCode}
                    </span>
                  )}
                  {currentBlueprint.sbcCodeBasis && (
                    <span className="text-emerald-400/90 font-mono hidden sm:inline">
                      ({currentBlueprint.sbcCodeBasis})
                    </span>
                  )}
                </>
              ) : (
                <span className="text-slate-400">
                  {language === 'ar' ? 'انقر على السهم لعرض المخططات المحفوظة' : 'Click to pick from library'}
                </span>
              )}
            </div>
          </div>
        </button>

        {/* The Explicit User-Requested Dropdown Trigger Arrow Button ⬇️ */}
        <button
          type="button"
          onClick={() => {
            loadData();
            setIsOpen(!isOpen);
          }}
          title={language === 'ar' ? 'فتح قائمة المخططات المحفوظة ()' : 'Open Blueprint Dropdown'}
          className={`px-3 bg-gradient-to-b from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-600 text-white flex items-center justify-center border-s border-sky-400/40 cursor-pointer transition-all ${
            isOpen ? 'brightness-125' : ''
          }`}
        >
          <div className="flex items-center gap-1 font-black text-xs">
            
            
          </div>
        </button>
      </div>

      {/* Floating Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-full mt-1.5 left-0 right-0 sm:min-w-[420px] max-w-[500px] z-50 bg-[#0b1324] border-2 border-sky-500/50 rounded-2xl shadow-2xl overflow-hidden backdrop-blur-md text-slate-200 flex flex-col max-h-[460px] animate-in fade-in zoom-in-95 duration-150">
          {/* Search Header */}
          <div className="p-3 bg-[#080e1a] border-b border-slate-800 space-y-2 shrink-0">
            <div className="relative">
              
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  language === 'ar'
                    ? 'ابحث باسم المخطط أو نوعه (أرصفة، كهرباء، مناهل، طرق...)'
                    : 'Search blueprints by name, category or sheet...'
                }
                className="w-full bg-[#10192e] border border-slate-700 focus:border-sky-400 text-white rounded-xl px-8 py-1.5 text-xs focus:outline-none placeholder:text-slate-500"
                autoFocus
              />
            </div>

            {/* Quick Filter Category Chips */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar text-[10px]">
              <button
                type="button"
                onClick={() => setSelectedTypeFilter('all')}
                className={`px-2 py-0.5 rounded-lg font-bold shrink-0 transition-colors ${
                  selectedTypeFilter === 'all'
                    ? 'bg-sky-500 text-slate-950 font-black'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {language === 'ar' ? 'الكل' : 'All'} ({blueprints.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedTypeFilter('sidewalks')}
                className={`px-2 py-0.5 rounded-lg font-bold shrink-0 transition-colors ${
                  selectedTypeFilter === 'sidewalks'
                    ? 'bg-sky-500 text-slate-950 font-black'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                 {language === 'ar' ? 'أرصفة' : 'Sidewalks'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedTypeFilter('electrical')}
                className={`px-2 py-0.5 rounded-lg font-bold shrink-0 transition-colors ${
                  selectedTypeFilter === 'electrical'
                    ? 'bg-amber-500 text-slate-950 font-black'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                 {language === 'ar' ? 'كهرباء' : 'Electrical'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedTypeFilter('water_sewage')}
                className={`px-2 py-0.5 rounded-lg font-bold shrink-0 transition-colors ${
                  selectedTypeFilter === 'water_sewage'
                    ? 'bg-cyan-500 text-slate-950 font-black'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                 {language === 'ar' ? 'مياه ومناهل' : 'Water/Manholes'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedTypeFilter('roads')}
                className={`px-2 py-0.5 rounded-lg font-bold shrink-0 transition-colors ${
                  selectedTypeFilter === 'roads'
                    ? 'bg-emerald-500 text-slate-950 font-black'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                 {language === 'ar' ? 'طرق' : 'Roads'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedTypeFilter('structural')}
                className={`px-2 py-0.5 rounded-lg font-bold shrink-0 transition-colors ${
                  selectedTypeFilter === 'structural'
                    ? 'bg-indigo-500 text-slate-950 font-black'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                 {language === 'ar' ? 'إنشائي' : 'Structural'}
              </button>
            </div>
          </div>

          {/* List of Saved Blueprints */}
          <div className="p-2 overflow-y-auto space-y-1.5 flex-1 divide-y divide-slate-800/60">
            {filteredBlueprints.length === 0 ? (
              <div className="py-6 text-center text-slate-400 space-y-1">
                <p className="text-xs">
                  {language === 'ar' ? 'لا توجد مخططات مطابقة للبحث' : 'No matching blueprints found'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {language === 'ar' ? 'يمكنك رفع مخطط جديد باستخدام الخيار في الأسفل' : 'You can upload a new blueprint below'}
                </p>
              </div>
            ) : (
              filteredBlueprints.map((bp) => {
                const isSelected = bp.id === selectedBlueprintId;
                return (
                  <button
                    key={bp.id}
                    type="button"
                    onClick={() => handleSelect(bp)}
                    className={`w-full p-2 rounded-xl text-right sm:text-start transition-all cursor-pointer flex items-center justify-between gap-2.5 group ${
                      isSelected
                        ? 'bg-sky-950/70 border border-sky-400 text-white'
                        : 'hover:bg-[#111e38] text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden flex-1">
                      {/* Thumbnail */}
                      <div className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                        {bp.fileDataUrl ? (
                          <img
                            src={bp.fileDataUrl}
                            alt={bp.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <span className="text-[10px] font-mono font-bold text-slate-400">BP</span>
                        )}
                      </div>

                      {/* Content */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-xs text-white truncate block">
                            {bp.name}
                          </span>
                          {isSelected && (
                            <span className="text-xs font-bold text-emerald-400">✓</span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 text-[10px] mt-0.5 flex-wrap">
                          <span className={`px-1.5 py-0.2 rounded border text-[9.5px] font-bold ${getTypeColor(bp.blueprintType)}`}>
                            {bp.blueprintTypeLabel}
                          </span>
                          {bp.sheetCode && (
                            <span className="font-mono text-slate-400 font-bold bg-slate-800/80 px-1 rounded">
                              {bp.sheetCode}
                            </span>
                          )}
                          {bp.sbcCodeBasis && (
                            <span className="text-emerald-400 font-mono text-[9.5px]">
                              {bp.sbcCodeBasis}
                            </span>
                          )}
                          {bp.classificationMethod === 'ai_auto' ? (
                            <span className="text-sky-400 flex items-center gap-0.5 text-[9.5px]">
                              
                              <span>{language === 'ar' ? 'آلي' : 'AI'}</span>
                            </span>
                          ) : (
                            <span className="text-amber-400 text-[9.5px]">
                               {language === 'ar' ? 'يدوي' : 'Manual'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <span className="text-[10px] px-2 py-1 rounded bg-sky-500/10 group-hover:bg-sky-500 group-hover:text-slate-950 text-sky-300 font-bold shrink-0 transition-colors">
                      {language === 'ar' ? 'تحميل' : 'Select'}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* User Requirement: في أسفل القائمة خيار: «➕ رفع مخطط جديد» ليُضاف للقائمة ويبقى متاحاً في المستقبل */}
          <div className="p-2.5 bg-[#080d1a] border-t border-sky-500/40 shrink-0">
            <button
              type="button"
              onClick={() => setIsUploadModalOpen(true)}
              className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all hover:scale-[1.01]"
            >
              
              <span>{language === 'ar' ? 'رفع مخطط جديد وحفظه في المكتبة' : '+ Upload New Blueprint & Save to Library'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Upload Blueprint Modal */}
      <UploadBlueprintModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onBlueprintSaved={handleNewBlueprintUploaded}
      />
    </div>
  );
};
