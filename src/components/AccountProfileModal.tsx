import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../i18n';

interface AccountProfileModalProps {
  isOpen: boolean;
  initialTab?: 'profile' | 'records';
  onClose: () => void;
  onOpenLocalArchive?: () => void;
}

export const AccountProfileModal: React.FC<AccountProfileModalProps> = ({
  isOpen,
  initialTab = 'profile',
  onClose,
  onOpenLocalArchive,
}) => {
  const {
    user,
    cloudInspections,
    cloudProjects,
    isSyncingData,
    updateUserProfile,
    refreshUserRecords,
    syncProjectRecord,
    deleteAccountAndData,
    signOutUser,
  } = useAuth();
  const { language, dir } = useI18n();
  const isAr = language === 'ar';

  const [activeTab, setActiveTab] = useState<'profile' | 'records'>(initialTab);
  const [fullName, setFullName] = useState<string>('');
  const [organizationName, setOrganizationName] = useState<string>('');
  const [licenseNumber, setLicenseNumber] = useState<string>('');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Add quick project state
  const [newProjectName, setNewProjectName] = useState<string>('');
  const [newProjectLocation, setNewProjectLocation] = useState<string>('');
  const [newProjectContractor, setNewProjectContractor] = useState<string>('');

  // In-app delete confirmation state (no window.confirm)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setSaveMessage(null);
      setErrorMessage(null);
      setConfirmDeleteOpen(false);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setOrganizationName(user.organizationName || '');
      setLicenseNumber(user.licenseNumber || '');
    }
  }, [user]);

  if (!isOpen || !user) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMessage(null);
    setErrorMessage(null);
    setIsSaving(true);
    const ok = await updateUserProfile({
      fullName,
      organizationName,
      licenseNumber,
    });
    setIsSaving(false);
    if (ok) {
      setSaveMessage(
        isAr ? 'تم حفظ بيانات الحساب والمهندس بنجاح.' : 'Profile details saved successfully.'
      );
    } else {
      setErrorMessage(isAr ? 'تعذر حفظ التعديلات حالياً.' : 'Could not save profile changes.');
    }
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    await syncProjectRecord({
      projectName: newProjectName.trim(),
      companyOrEntity: user.organizationName,
      location: newProjectLocation.trim(),
      contractor: newProjectContractor.trim(),
    });
    setNewProjectName('');
    setNewProjectLocation('');
    setNewProjectContractor('');
    setSaveMessage(isAr ? 'تم حفظ المشروع ضمن حسابك.' : 'Project saved to your account.');
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    setErrorMessage(null);
    const res = await deleteAccountAndData(language);
    setIsDeleting(false);
    if (res.ok) {
      onClose();
    } else if (res.message) {
      setErrorMessage(res.message);
      setConfirmDeleteOpen(false);
    }
  };

  const providerLabel =
    user.provider === 'google'
      ? isAr
        ? 'حساب Google موثّق'
        : 'Verified Google Account'
      : user.provider === 'password'
      ? isAr
        ? 'حساب بريد إلكتروني'
        : 'Email Account'
      : isAr
      ? 'الوضع التجريبي المحلي'
      : 'Local Demo Mode';

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[#0b1222] border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#070b14] border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-black text-white font-serif">
              {isAr ? 'إدارة الحساب والمشاريع المحفوظة' : 'Account & Saved Records'}
            </h2>
            <p className="text-xs text-slate-400">
              {user.fullName} — {user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white font-black text-lg flex items-center justify-center cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 pt-4 pb-2 bg-[#0b1222] border-b border-slate-800/80 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            {isAr ? 'حسابي وبيانات المهندس/الشركة' : 'My Account & Organization'}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('records');
              void refreshUserRecords();
            }}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-colors cursor-pointer ${
              activeTab === 'records'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            {isAr
              ? `مشاريعي وفحوصاتي المحفوظة (${cloudInspections.length})`
              : `My Saved Projects & Inspections (${cloudInspections.length})`}
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {saveMessage && (
            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs font-bold">
              {saveMessage}
            </div>
          )}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-bold">
              {errorMessage}
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="space-y-6">
              {/* Account Status Summary */}
              <div className="p-4 rounded-2xl bg-[#070b14] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-400">
                    {isAr ? 'نوع الجلسة وحالة الحفظ المحلي' : 'Session Type & Local Storage Status'}
                  </div>
                  <div className="text-sm font-black text-white">{providerLabel}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-lg text-xs font-bold border bg-emerald-500/10 text-emerald-300 border-emerald-500/30">
                    {isAr ? 'حفظ محلي آمن (LocalStorage / IndexedDB)' : 'Local Storage Active (LocalStorage / IndexedDB)'}
                  </span>
                </div>
              </div>

              {/* Editable Engineer & Organization Form */}
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {isAr ? 'الاسم الكامل للمهندس / المستخدم' : 'Full Name'}
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b14] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {isAr ? 'اسم المكتب الهندسي / الشركة / المشروع' : 'Engineering Office / Company / Project'}
                    </label>
                    <input
                      type="text"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      placeholder={isAr ? 'أدخل اسم المكتب أو الشركة' : 'Enter firm or company name'}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b14] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white placeholder:text-slate-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {isAr ? 'رقم الاعتماد المهني / الرخصة (اختياري)' : 'Engineering License Number (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value)}
                      placeholder="SCE-XXXXXX"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b14] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white placeholder:text-slate-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {isAr ? 'البريد الإلكتروني المسجل' : 'Registered Email'}
                    </label>
                    <input
                      type="email"
                      disabled
                      dir="ltr"
                      value={user.email}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/60 border border-slate-800 text-sm text-slate-400 cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    {isSaving
                      ? isAr
                        ? 'جاري الحفظ...'
                        : 'Saving...'
                      : isAr
                      ? 'حفظ التعديلات'
                      : 'Save Changes'}
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await signOutUser();
                      onClose();
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                  >
                    {isAr ? 'تسجيل الخروج' : 'Sign Out'}
                  </button>
                </div>
              </form>

              {/* Delete Account & Data Section (Privacy Policy Right) */}
              <div className="p-4 rounded-2xl bg-rose-950/20 border border-rose-500/30 space-y-3">
                <div>
                  <h3 className="text-sm font-black text-rose-300">
                    {isAr ? 'حذف الحساب وكافة البيانات المرتبطة به' : 'Delete Account & All Associated Data'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {isAr
                      ? 'يمكنك حذف حسابك وكافة بيانات مشاريعك وسجلات الفحوصات المحفوظة في أي وقت بشكل نهائي وفقاً لسياسة الخصوصية.'
                      : 'You may permanently delete your account along with all saved project records and inspection logs at any time under our Privacy Policy.'}
                  </p>
                </div>

                {!confirmDeleteOpen ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="px-4 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 text-xs font-bold cursor-pointer"
                  >
                    {isAr ? 'طلب حذف الحساب والبيانات' : 'Request Account & Data Deletion'}
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-[#070b14] border border-rose-500/50 space-y-3">
                    <p className="text-xs font-bold text-rose-200">
                      {isAr
                        ? 'تأكيد نهائي: سيتم حذف حسابك وجميع مشاريعك وفحوصاتك المحفوظة ولا يمكن التراجع عن هذا الإجراء.'
                        : 'Final confirmation: your account and all saved projects and inspections will be permanently deleted.'}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={handleDeleteAccount}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-black cursor-pointer"
                      >
                        {isDeleting
                          ? isAr
                            ? 'جاري الحذف...'
                            : 'Deleting...'
                          : isAr
                          ? 'تأكيد الحذف النهائي'
                          : 'Confirm Permanent Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOpen(false)}
                        className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                      >
                        {isAr ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'records' && (
            <div className="space-y-6">
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-400">
                  {isAr
                    ? 'البيانات المعروضة هنا خاصة بحسابك فقط ومفصولة عن بقية المستخدمين.'
                    : 'All records displayed here belong exclusively to your account.'}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void refreshUserRecords()}
                    disabled={isSyncingData}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    {isSyncingData
                      ? isAr
                        ? 'جاري التحديث...'
                        : 'Syncing...'
                      : isAr
                      ? 'تحديث السجل'
                      : 'Refresh'}
                  </button>
                  {onOpenLocalArchive && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenLocalArchive();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                    >
                      {isAr ? 'فتح أرشيف المشاريع الكامل' : 'Open Full Projects Archive'}
                    </button>
                  )}
                </div>
              </div>

              {/* Saved Inspections List */}
              <div className="space-y-3">
                <h3 className="text-sm font-black text-amber-300">
                  {isAr ? 'سجل الفحوصات والتقارير المحفوظة' : 'Saved Inspection History'}
                </h3>
                {cloudInspections.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-[#070b14] border border-slate-800 text-xs text-slate-400 text-center">
                    {isAr
                      ? 'لا توجد فحوصات محفوظة في حسابك حتى الآن. عند تنفيذ أي فحص جديد سيُحفظ ملخصه تلقائياً هنا.'
                      : 'No saved inspections in your account yet. Newly completed inspections are automatically recorded here.'}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {cloudInspections.map((item) => (
                      <div
                        key={item.id}
                        className="p-4 rounded-2xl bg-[#070b14] border border-slate-800 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-black text-white">{item.title}</div>
                            <div className="text-[11px] text-slate-400">
                              {[item.projectName, item.location, item.blueprintName]
                                .filter(Boolean)
                                .join(' • ')}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-black">
                              {isAr ? `الامتثال: ${item.complianceScore}%` : `Compliance: ${item.complianceScore}%`}
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 font-bold">
                              {isAr ? `الملاحظات: ${item.findingsCount}` : `Findings: ${item.findingsCount}`}
                            </span>
                          </div>
                        </div>
                        {item.executiveSummary && (
                          <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                            {item.executiveSummary}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-1">
                          <span>
                            {isAr ? `حرج: ${item.criticalDefectsCount}` : `Critical: ${item.criticalDefectsCount}`}
                          </span>
                          <span>
                            {isAr ? `متوسط: ${item.mediumDefectsCount}` : `Medium: ${item.mediumDefectsCount}`}
                          </span>
                          <span>
                            {isAr ? `بسيط: ${item.minorDefectsCount}` : `Minor: ${item.minorDefectsCount}`}
                          </span>
                          {item.createdAtMs && (
                            <span>
                              {new Date(item.createdAtMs).toLocaleDateString(isAr ? 'ar-SA' : 'en-US')}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Saved User Projects + Quick Add */}
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <h3 className="text-sm font-black text-sky-300">
                  {isAr ? 'مشاريعي المسجلة في الحساب' : 'My Registered Projects'}
                </h3>

                <form onSubmit={handleAddProject} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    required
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder={isAr ? 'اسم المشروع الجديد' : 'New project name'}
                    className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#070b14] border border-slate-700 text-xs text-white placeholder:text-slate-600"
                  />
                  <input
                    type="text"
                    value={newProjectLocation}
                    onChange={(e) => setNewProjectLocation(e.target.value)}
                    placeholder={isAr ? 'المدينة / الموقع' : 'Location'}
                    className="px-3 py-2 rounded-xl bg-[#070b14] border border-slate-700 text-xs text-white placeholder:text-slate-600"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black cursor-pointer"
                  >
                    {isAr ? 'إضافة مشروع' : 'Add Project'}
                  </button>
                </form>

                {cloudProjects.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-[#070b14] border border-slate-800 text-xs text-slate-400 text-center">
                    {isAr ? 'لم يتم تسجيل مشاريع إضافية في حسابك بعد.' : 'No registered projects yet.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {cloudProjects.map((proj) => (
                      <div
                        key={proj.id}
                        className="p-3.5 rounded-2xl bg-[#070b14] border border-slate-800 space-y-1"
                      >
                        <div className="text-xs font-black text-white">{proj.projectName}</div>
                        <div className="text-[11px] text-slate-400">
                          {[proj.location, proj.companyOrEntity, proj.contractor]
                            .filter(Boolean)
                            .join(' • ') || (isAr ? 'مشروع هندسي مسجل' : 'Registered project')}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
