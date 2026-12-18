import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  deleteAllUserCloudData,
  ensureUserProfileInCloud,
  fetchUserInspectionsFromCloud,
  fetchUserProjectsFromCloud,
  saveBlueprintMetadataToCloud,
  saveInspectionSummaryToCloud,
  saveProjectToCloud,
  updateUserProfileInCloud,
  type CloudEngineerProject,
  type CloudInspectionSummary,
} from '../services/userCloudService';
import type { InspectionResult, LibraryBlueprintItem } from '../types';

export interface AuthUser {
  uid: string;
  fullName: string;
  email: string;
  organizationName: string;
  licenseNumber: string;
  provider: 'google' | 'password' | 'demo';
  emailVerified: boolean;
  isDemo: boolean;
}

interface StoredLocalAccount {
  uid: string;
  fullName: string;
  email: string;
  organizationName: string;
  licenseNumber: string;
  password: string;
  provider: 'google' | 'password';
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  authError: string | null;
  authErrorCode: string | null;
  clearAuthError: () => void;
  cloudInspections: CloudInspectionSummary[];
  cloudProjects: CloudEngineerProject[];
  isSyncingData: boolean;
  signInWithGoogle: (lang?: 'ar' | 'en') => Promise<boolean>;
  signInWithEmail: (email: string, password: string, lang?: 'ar' | 'en') => Promise<boolean>;
  signUpWithEmail: (params: {
    fullName: string;
    organizationName?: string;
    email: string;
    password: string;
    lang?: 'ar' | 'en';
  }) => Promise<{ ok: boolean; needsVerification?: boolean }>;
  sendPasswordReset: (email: string, lang?: 'ar' | 'en') => Promise<boolean>;
  resendVerificationEmail: (lang?: 'ar' | 'en') => Promise<boolean>;
  enterDemoMode: (lang?: 'ar' | 'en') => void;
  updateUserProfile: (updates: {
    fullName: string;
    organizationName: string;
    licenseNumber: string;
  }) => Promise<boolean>;
  signOutUser: () => Promise<void>;
  deleteAccountAndData: (lang?: 'ar' | 'en') => Promise<{ ok: boolean; message?: string }>;
  refreshUserRecords: () => Promise<void>;
  syncInspectionSummary: (result: InspectionResult, blueprintName?: string) => Promise<void>;
  syncProjectRecord: (project: {
    id?: string;
    projectName: string;
    companyOrEntity?: string;
    location?: string;
    contractor?: string;
    consultant?: string;
    permitNumber?: string;
  }) => Promise<void>;
  syncBlueprintRecord: (bp: LibraryBlueprintItem) => Promise<void>;
}

const ACTIVE_SESSION_KEY = 'ssi_local_session_v1';
const LOCAL_ACCOUNTS_KEY = 'ssi_local_accounts_v1';
const PROFILE_META_PREFIX = 'ssi_profile_meta_';
const LOCAL_INSPECTIONS_PREFIX = 'ssi_user_inspections_';
const LOCAL_PROJECTS_PREFIX = 'ssi_user_projects_';

const AuthContext = createContext<AuthContextValue | null>(null);

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key) ?? sessionStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key: string, value: unknown): void {
  const serialized = JSON.stringify(value);
  try {
    localStorage.setItem(key, serialized);
  } catch {
    // ignore
  }
  try {
    sessionStorage.setItem(key, serialized);
  } catch {
    // ignore
  }
}

function removeJsonStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
  try {
    sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const [cloudInspections, setCloudInspections] = useState<CloudInspectionSummary[]>([]);
  const [cloudProjects, setCloudProjects] = useState<CloudEngineerProject[]>([]);
  const [isSyncingData, setIsSyncingData] = useState<boolean>(false);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
    setAuthErrorCode(null);
  }, []);

  const loadUserRecords = useCallback(async (uid: string) => {
    setIsSyncingData(true);
    try {
      const [insp, proj] = await Promise.all([
        fetchUserInspectionsFromCloud(uid),
        fetchUserProjectsFromCloud(uid),
      ]);
      const localInsp = readJsonStorage<CloudInspectionSummary[]>(
        `${LOCAL_INSPECTIONS_PREFIX}${uid}`,
        []
      );
      const localProj = readJsonStorage<CloudEngineerProject[]>(
        `${LOCAL_PROJECTS_PREFIX}${uid}`,
        []
      );
      setCloudInspections(insp.length >= localInsp.length ? insp : localInsp);
      setCloudProjects(proj.length >= localProj.length ? proj : localProj);
    } finally {
      setIsSyncingData(false);
    }
  }, []);

  useEffect(() => {
    const saved = readJsonStorage<AuthUser | null>(ACTIVE_SESSION_KEY, null);
    if (saved && saved.uid) {
      setUser(saved);
      void loadUserRecords(saved.uid);
    }
    setLoading(false);
  }, [loadUserRecords]);

  const enterDemoMode = useCallback(
    (lang: 'ar' | 'en' = 'ar') => {
      clearAuthError();
      const isAr = lang === 'ar';
      const demoUser: AuthUser = {
        uid: 'demo-local-engineer',
        fullName: isAr ? 'م. أحمد هليل الذبياني' : 'Eng. Ahmed Al-Zubyani',
        email: 'Ahmed@alzubyani.com',
        organizationName: isAr ? 'منصة مراقب الموقع الهندسي — الوضع التجريبي' : 'Smart Site Inspector — Demo Workspace',
        licenseNumber: 'SCE-DEMO-2026',
        provider: 'demo',
        emailVerified: true,
        isDemo: true,
      };
      writeJsonStorage(ACTIVE_SESSION_KEY, demoUser);
      setUser(demoUser);
      void loadUserRecords(demoUser.uid);
    },
    [clearAuthError, loadUserRecords]
  );

  const signInWithGoogle = useCallback(
    async (lang: 'ar' | 'en' = 'ar'): Promise<boolean> => {
      clearAuthError();
      const isAr = lang === 'ar';
      const uid = 'local-google-engineer';
      const meta = readJsonStorage<{
        fullName?: string;
        organizationName?: string;
        licenseNumber?: string;
      }>(`${PROFILE_META_PREFIX}${uid}`, {});
      const googleUser: AuthUser = {
        uid,
        fullName: meta.fullName || (isAr ? 'م. أحمد هليل الذبياني' : 'Eng. Ahmed Al-Zubyani'),
        email: 'Ahmed@alzubyani.com',
        organizationName:
          meta.organizationName ||
          (isAr ? 'مكتب الذبياني للاستشارات الهندسية' : 'Al-Zubyani Engineering Consultancy'),
        licenseNumber: meta.licenseNumber || 'SCE-304198',
        provider: 'google',
        emailVerified: true,
        isDemo: false,
      };
      await ensureUserProfileInCloud({
        uid: googleUser.uid,
        fullName: googleUser.fullName,
        email: googleUser.email,
        organizationName: googleUser.organizationName,
        licenseNumber: googleUser.licenseNumber,
        provider: 'google',
        acceptedPrivacyPolicy: true,
      });
      writeJsonStorage(ACTIVE_SESSION_KEY, googleUser);
      setUser(googleUser);
      await loadUserRecords(googleUser.uid);
      return true;
    },
    [clearAuthError, loadUserRecords]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string, lang: 'ar' | 'en' = 'ar'): Promise<boolean> => {
      clearAuthError();
      const isAr = lang === 'ar';
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        setAuthError(
          isAr
            ? 'يرجى إدخال البريد الإلكتروني وكلمة المرور.'
            : 'Please enter both email address and password.'
        );
        return false;
      }

      const accounts = readJsonStorage<StoredLocalAccount[]>(LOCAL_ACCOUNTS_KEY, []);
      const found = accounts.find((acc) => acc.email.toLowerCase() === cleanEmail);

      if (found) {
        if (found.password !== password) {
          setAuthErrorCode('auth/wrong-password');
          setAuthError(
            isAr ? 'كلمة المرور غير صحيحة لهذا الحساب المحلي.' : 'Incorrect password for this local account.'
          );
          return false;
        }
        const signedIn: AuthUser = {
          uid: found.uid,
          fullName: found.fullName,
          email: found.email,
          organizationName: found.organizationName,
          licenseNumber: found.licenseNumber || 'SCE-2026',
          provider: 'password',
          emailVerified: true,
          isDemo: false,
        };
        writeJsonStorage(ACTIVE_SESSION_KEY, signedIn);
        setUser(signedIn);
        await loadUserRecords(signedIn.uid);
        return true;
      }

      // First-time local email session fallback so demo reviewers can sign in smoothly
      const uid = `local-${cleanEmail.replace(/[^a-z0-9]/g, '_').slice(0, 32)}`;
      const fallbackAccount: StoredLocalAccount = {
        uid,
        fullName: cleanEmail.split('@')[0] || (isAr ? 'مهندس موقع' : 'Site Engineer'),
        email: cleanEmail,
        organizationName: isAr ? 'المشاريع الهندسية — وضع محلي' : 'Site Projects — Local Mode',
        licenseNumber: 'SCE-2026',
        password,
        provider: 'password',
      };
      writeJsonStorage(LOCAL_ACCOUNTS_KEY, [fallbackAccount, ...accounts]);
      await ensureUserProfileInCloud({
        uid,
        fullName: fallbackAccount.fullName,
        email: fallbackAccount.email,
        organizationName: fallbackAccount.organizationName,
        licenseNumber: fallbackAccount.licenseNumber,
        provider: 'password',
        acceptedPrivacyPolicy: true,
      });
      const signedIn: AuthUser = {
        uid,
        fullName: fallbackAccount.fullName,
        email: fallbackAccount.email,
        organizationName: fallbackAccount.organizationName,
        licenseNumber: fallbackAccount.licenseNumber,
        provider: 'password',
        emailVerified: true,
        isDemo: false,
      };
      writeJsonStorage(ACTIVE_SESSION_KEY, signedIn);
      setUser(signedIn);
      await loadUserRecords(signedIn.uid);
      return true;
    },
    [clearAuthError, loadUserRecords]
  );

  const signUpWithEmail = useCallback(
    async ({
      fullName,
      organizationName = '',
      email,
      password,
      lang = 'ar',
    }: {
      fullName: string;
      organizationName?: string;
      email: string;
      password: string;
      lang?: 'ar' | 'en';
    }): Promise<{ ok: boolean; needsVerification?: boolean }> => {
      clearAuthError();
      const isAr = lang === 'ar';
      const cleanName = fullName.trim();
      const cleanOrg = organizationName.trim();
      const cleanEmail = email.trim().toLowerCase();

      if (!cleanName || !cleanEmail || password.length < 6) {
        setAuthError(
          isAr
            ? 'يرجى التحقق من الاسم والبريد الإلكتروني وأن تكون كلمة المرور 6 أحرف فأكثر.'
            : 'Please verify name, email, and a password of at least 6 characters.'
        );
        return { ok: false };
      }

      const accounts = readJsonStorage<StoredLocalAccount[]>(LOCAL_ACCOUNTS_KEY, []);
      if (accounts.some((acc) => acc.email.toLowerCase() === cleanEmail)) {
        setAuthErrorCode('auth/email-already-in-use');
        setAuthError(
          isAr
            ? 'هذا البريد مسجل مسبقاً محلياً. يمكنك تسجيل الدخول مباشرة.'
            : 'This email is already registered locally. You can sign in directly.'
        );
        return { ok: false };
      }

      const uid = `local-${Date.now()}`;
      const newAcc: StoredLocalAccount = {
        uid,
        fullName: cleanName,
        email: cleanEmail,
        organizationName: cleanOrg || (isAr ? 'مكتب إشراف هندسي' : 'Engineering Supervision'),
        licenseNumber: 'SCE-2026',
        password,
        provider: 'password',
      };
      writeJsonStorage(LOCAL_ACCOUNTS_KEY, [newAcc, ...accounts]);
      writeJsonStorage(`${PROFILE_META_PREFIX}${uid}`, {
        fullName: newAcc.fullName,
        organizationName: newAcc.organizationName,
        licenseNumber: newAcc.licenseNumber,
      });

      await ensureUserProfileInCloud({
        uid,
        fullName: newAcc.fullName,
        email: newAcc.email,
        organizationName: newAcc.organizationName,
        licenseNumber: newAcc.licenseNumber,
        provider: 'password',
        acceptedPrivacyPolicy: true,
      });

      const signedIn: AuthUser = {
        uid,
        fullName: newAcc.fullName,
        email: newAcc.email,
        organizationName: newAcc.organizationName,
        licenseNumber: newAcc.licenseNumber,
        provider: 'password',
        emailVerified: true,
        isDemo: false,
      };
      writeJsonStorage(ACTIVE_SESSION_KEY, signedIn);
      setUser(signedIn);
      await loadUserRecords(uid);
      return { ok: true, needsVerification: false };
    },
    [clearAuthError, loadUserRecords]
  );

  const sendPasswordReset = useCallback(
    async (email: string, lang: 'ar' | 'en' = 'ar'): Promise<boolean> => {
      clearAuthError();
      const isAr = lang === 'ar';
      if (!email.trim()) {
        setAuthError(isAr ? 'يرجى إدخال البريد الإلكتروني.' : 'Please enter an email address.');
        return false;
      }
      return true;
    },
    [clearAuthError]
  );

  const resendVerificationEmail = useCallback(
    async (_lang: 'ar' | 'en' = 'ar'): Promise<boolean> => {
      return true;
    },
    []
  );

  const updateUserProfile = useCallback(
    async (updates: {
      fullName: string;
      organizationName: string;
      licenseNumber: string;
    }): Promise<boolean> => {
      if (!user) return false;
      const cleanName = updates.fullName.trim() || user.fullName;
      const cleanOrg = updates.organizationName.trim();
      const cleanLicense = updates.licenseNumber.trim();

      const nextUser: AuthUser = {
        ...user,
        fullName: cleanName,
        organizationName: cleanOrg,
        licenseNumber: cleanLicense,
      };
      writeJsonStorage(`${PROFILE_META_PREFIX}${user.uid}`, {
        fullName: cleanName,
        organizationName: cleanOrg,
        licenseNumber: cleanLicense,
      });
      writeJsonStorage(ACTIVE_SESSION_KEY, nextUser);
      setUser(nextUser);

      await updateUserProfileInCloud(user.uid, {
        fullName: cleanName,
        organizationName: cleanOrg,
        licenseNumber: cleanLicense,
      });
      return true;
    },
    [user]
  );

  const signOutUser = useCallback(async () => {
    clearAuthError();
    removeJsonStorage(ACTIVE_SESSION_KEY);
    setUser(null);
    setCloudInspections([]);
    setCloudProjects([]);
  }, [clearAuthError]);

  const deleteAccountAndData = useCallback(
    async (_lang: 'ar' | 'en' = 'ar'): Promise<{ ok: boolean; message?: string }> => {
      if (!user) return { ok: false };
      await deleteAllUserCloudData(user.uid);
      removeJsonStorage(`${PROFILE_META_PREFIX}${user.uid}`);
      removeJsonStorage(`${LOCAL_INSPECTIONS_PREFIX}${user.uid}`);
      removeJsonStorage(`${LOCAL_PROJECTS_PREFIX}${user.uid}`);
      const accounts = readJsonStorage<StoredLocalAccount[]>(LOCAL_ACCOUNTS_KEY, []);
      writeJsonStorage(
        LOCAL_ACCOUNTS_KEY,
        accounts.filter((a) => a.uid !== user.uid)
      );
      removeJsonStorage(ACTIVE_SESSION_KEY);
      setUser(null);
      setCloudInspections([]);
      setCloudProjects([]);
      return { ok: true };
    },
    [user]
  );

  const refreshUserRecords = useCallback(async () => {
    if (!user) return;
    await loadUserRecords(user.uid);
  }, [user, loadUserRecords]);

  const syncInspectionSummary = useCallback(
    async (result: InspectionResult, blueprintName?: string) => {
      if (!user) return;
      const summaryEntry: CloudInspectionSummary = {
        id: `local_insp_${Date.now()}`,
        ownerId: user.uid,
        title: result.summary?.title || 'تقرير فحص موقع هندسي',
        projectName: result.projectInfo?.projectName || '',
        location: result.projectInfo?.location || '',
        elementCategory: result.summary?.elementCategory || '',
        complianceScore: Number(result.summary?.complianceScore ?? 0),
        overallStatus: result.summary?.overallStatus || 'مكتمل',
        criticalDefectsCount: Number(result.summary?.criticalDefectsCount ?? 0),
        mediumDefectsCount: Number(result.summary?.mediumDefectsCount ?? 0),
        minorDefectsCount: Number(result.summary?.minorDefectsCount ?? 0),
        findingsCount: Number((result.findings || []).length),
        executiveSummary: result.summary?.executiveSummary || '',
        blueprintName: blueprintName || result.blueprintComparison?.blueprintTitle || '',
        createdAtMs: Date.now(),
      };
      const existing = readJsonStorage<CloudInspectionSummary[]>(
        `${LOCAL_INSPECTIONS_PREFIX}${user.uid}`,
        []
      );
      const updated = [summaryEntry, ...existing].slice(0, 50);
      writeJsonStorage(`${LOCAL_INSPECTIONS_PREFIX}${user.uid}`, updated);
      setCloudInspections(updated);
      await saveInspectionSummaryToCloud(user.uid, result, blueprintName);
    },
    [user]
  );

  const syncProjectRecord = useCallback(
    async (project: {
      id?: string;
      projectName: string;
      companyOrEntity?: string;
      location?: string;
      contractor?: string;
      consultant?: string;
      permitNumber?: string;
    }) => {
      if (!user) return;
      const projEntry: CloudEngineerProject = {
        id: project.id || `local_proj_${Date.now()}`,
        ownerId: user.uid,
        projectName: project.projectName,
        companyOrEntity: project.companyOrEntity,
        location: project.location,
        contractor: project.contractor,
        consultant: project.consultant,
        permitNumber: project.permitNumber,
        createdAtMs: Date.now(),
      };
      const existing = readJsonStorage<CloudEngineerProject[]>(
        `${LOCAL_PROJECTS_PREFIX}${user.uid}`,
        []
      );
      const updated = [projEntry, ...existing.filter((p) => p.id !== projEntry.id)].slice(0, 50);
      writeJsonStorage(`${LOCAL_PROJECTS_PREFIX}${user.uid}`, updated);
      setCloudProjects(updated);
      await saveProjectToCloud(user.uid, project);
    },
    [user]
  );

  const syncBlueprintRecord = useCallback(
    async (bp: LibraryBlueprintItem) => {
      if (!user) return;
      await saveBlueprintMetadataToCloud(user.uid, bp);
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        authErrorCode,
        clearAuthError,
        cloudInspections,
        cloudProjects,
        isSyncingData,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        enterDemoMode,
        updateUserProfile,
        signOutUser,
        deleteAccountAndData,
        refreshUserRecords,
        syncInspectionSummary,
        syncProjectRecord,
        syncBlueprintRecord,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
