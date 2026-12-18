import { InspectionResult, LibraryBlueprintItem } from '../types';

export interface CloudUserProfile {
  uid: string;
  fullName: string;
  email: string;
  organizationName?: string;
  licenseNumber?: string;
  provider: 'google' | 'password';
  acceptedPrivacyPolicy: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CloudEngineerProject {
  id: string;
  ownerId: string;
  projectName: string;
  companyOrEntity?: string;
  location?: string;
  contractor?: string;
  consultant?: string;
  permitNumber?: string;
  createdAtMs?: number;
}

export interface CloudInspectionSummary {
  id: string;
  ownerId: string;
  projectId?: string;
  title: string;
  projectName?: string;
  location?: string;
  elementCategory?: string;
  complianceScore: number;
  overallStatus: string;
  criticalDefectsCount: number;
  mediumDefectsCount: number;
  minorDefectsCount: number;
  findingsCount: number;
  executiveSummary?: string;
  findingsSummary?: string[];
  blueprintName?: string;
  createdAtMs?: number;
}

export interface CloudBlueprintMetadata {
  id: string;
  ownerId: string;
  name: string;
  blueprintType: string;
  sheetCode?: string;
  projectName?: string;
  notes?: string;
  createdAtMs?: number;
}

const STORAGE_PREFIX = 'ssi_cloud_v1_';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `doc_${Date.now()}`;
}

function clampStr(val: string | undefined | null, maxLen: number): string {
  if (!val || typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function removeLocal(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${STORAGE_PREFIX}${key}`);
  } catch {
    // Ignore
  }
}

export async function fetchUserProfileFromCloud(uid: string): Promise<CloudUserProfile | null> {
  const safeUid = sanitizeId(uid);
  return readLocal<CloudUserProfile | null>(`profile_${safeUid}`, null);
}

export async function ensureUserProfileInCloud(profile: {
  uid: string;
  fullName: string;
  email: string;
  organizationName?: string;
  licenseNumber?: string;
  provider: 'google' | 'password';
  acceptedPrivacyPolicy: boolean;
}): Promise<void> {
  const safeUid = sanitizeId(profile.uid);
  const existing = readLocal<CloudUserProfile | null>(`profile_${safeUid}`, null);
  const now = new Date().toISOString();
  if (!existing) {
    writeLocal(`profile_${safeUid}`, {
      uid: safeUid,
      fullName: clampStr(profile.fullName, 120) || 'م. أحمد هليل الذبياني',
      email: clampStr(profile.email, 200) || 'Ahmed@alzubyani.com',
      organizationName: clampStr(profile.organizationName, 160),
      licenseNumber: clampStr(profile.licenseNumber, 60),
      provider: profile.provider,
      acceptedPrivacyPolicy: true,
      createdAt: now,
      updatedAt: now,
    });
  } else {
    writeLocal(`profile_${safeUid}`, {
      ...existing,
      fullName: clampStr(profile.fullName, 120) || existing.fullName,
      organizationName:
        profile.organizationName !== undefined
          ? clampStr(profile.organizationName, 160)
          : existing.organizationName,
      licenseNumber:
        profile.licenseNumber !== undefined
          ? clampStr(profile.licenseNumber, 60)
          : existing.licenseNumber,
      updatedAt: now,
    });
  }
}

export async function updateUserProfileInCloud(
  uid: string,
  updates: { fullName: string; organizationName: string; licenseNumber: string }
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const existing = readLocal<CloudUserProfile | null>(`profile_${safeUid}`, null);
  const now = new Date().toISOString();
  writeLocal(`profile_${safeUid}`, {
    uid: safeUid,
    email: existing?.email || 'Ahmed@alzubyani.com',
    provider: existing?.provider || 'password',
    acceptedPrivacyPolicy: true,
    createdAt: existing?.createdAt || now,
    fullName: clampStr(updates.fullName, 120) || 'م. أحمد هليل الذبياني',
    organizationName: clampStr(updates.organizationName, 160),
    licenseNumber: clampStr(updates.licenseNumber, 60),
    updatedAt: now,
  });
}

export async function saveInspectionSummaryToCloud(
  uid: string,
  result: InspectionResult,
  blueprintName?: string
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const list = readLocal<CloudInspectionSummary[]>(`inspections_${safeUid}`, []);
  const findingsSummary = (result.findings || [])
    .slice(0, 50)
    .map((f) => clampStr(`${f.id}: ${f.title} (${f.severity})`, 300));
  const entry: CloudInspectionSummary = {
    id: sanitizeId(`insp_${Date.now()}`),
    ownerId: safeUid,
    projectId: '',
    title: clampStr(result.summary?.title || 'تقرير فحص موقع هندسي', 200),
    projectName: clampStr(result.projectInfo?.projectName || '', 180),
    location: clampStr(result.projectInfo?.location || '', 180),
    elementCategory: clampStr(result.summary?.elementCategory || '', 120),
    complianceScore: Math.max(0, Math.min(100, Number(result.summary?.complianceScore ?? 0))),
    overallStatus: clampStr(result.summary?.overallStatus || 'مكتمل', 120),
    criticalDefectsCount: Math.max(0, Math.min(500, Number(result.summary?.criticalDefectsCount ?? 0))),
    mediumDefectsCount: Math.max(0, Math.min(500, Number(result.summary?.mediumDefectsCount ?? 0))),
    minorDefectsCount: Math.max(0, Math.min(500, Number(result.summary?.minorDefectsCount ?? 0))),
    findingsCount: Math.max(0, Math.min(500, Number((result.findings || []).length))),
    executiveSummary: clampStr(result.summary?.executiveSummary || '', 2000),
    findingsSummary,
    blueprintName: clampStr(blueprintName || result.blueprintComparison?.blueprintTitle || '', 200),
    createdAtMs: Date.now(),
  };
  writeLocal(`inspections_${safeUid}`, [entry, ...list].slice(0, 50));
}

export async function fetchUserInspectionsFromCloud(uid: string): Promise<CloudInspectionSummary[]> {
  const safeUid = sanitizeId(uid);
  return readLocal<CloudInspectionSummary[]>(`inspections_${safeUid}`, []);
}

export async function saveProjectToCloud(
  uid: string,
  project: {
    id?: string;
    projectName: string;
    companyOrEntity?: string;
    location?: string;
    contractor?: string;
    consultant?: string;
    permitNumber?: string;
  }
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const list = readLocal<CloudEngineerProject[]>(`projects_${safeUid}`, []);
  const docId = sanitizeId(project.id || `proj_${Date.now()}`);
  const entry: CloudEngineerProject = {
    id: docId,
    ownerId: safeUid,
    projectName: clampStr(project.projectName, 180) || 'مشروع هندسي',
    companyOrEntity: clampStr(project.companyOrEntity, 180),
    location: clampStr(project.location, 180),
    contractor: clampStr(project.contractor, 180),
    consultant: clampStr(project.consultant, 180),
    permitNumber: clampStr(project.permitNumber, 80),
    createdAtMs: Date.now(),
  };
  writeLocal(`projects_${safeUid}`, [entry, ...list.filter((p) => p.id !== docId)].slice(0, 50));
}

export async function fetchUserProjectsFromCloud(uid: string): Promise<CloudEngineerProject[]> {
  const safeUid = sanitizeId(uid);
  return readLocal<CloudEngineerProject[]>(`projects_${safeUid}`, []);
}

export async function saveBlueprintMetadataToCloud(
  uid: string,
  bp: LibraryBlueprintItem
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const list = readLocal<CloudBlueprintMetadata[]>(`blueprints_${safeUid}`, []);
  const docId = sanitizeId(bp.id || `bp_${Date.now()}`);
  const entry: CloudBlueprintMetadata = {
    id: docId,
    ownerId: safeUid,
    name: clampStr(bp.name, 200) || 'مخطط هندسي',
    blueprintType: clampStr(bp.blueprintType || 'other', 60),
    sheetCode: clampStr(bp.sheetCode, 80),
    projectName: clampStr(bp.projectName, 180),
    notes: clampStr(bp.notes, 1000),
    createdAtMs: Date.now(),
  };
  writeLocal(`blueprints_${safeUid}`, [entry, ...list.filter((b) => b.id !== docId)].slice(0, 50));
}

export async function deleteAllUserCloudData(uid: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  removeLocal(`profile_${safeUid}`);
  removeLocal(`inspections_${safeUid}`);
  removeLocal(`projects_${safeUid}`);
  removeLocal(`blueprints_${safeUid}`);
}
