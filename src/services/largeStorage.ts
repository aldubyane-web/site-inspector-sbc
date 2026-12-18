/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Large Data Storage Service (IndexedDB Data Vault)
 *
 * Designed to store high-resolution inspection photos, project dossiers,
 * blueprint comparisons, and official reports without hitting browser
 * localStorage limits (5MB).
 *
 * Automatically migrates existing data from localStorage and provides
 * safe fallback mechanisms.
 */

import { SavedInspectionRecord, ProjectFile } from '../types';

const DB_NAME = 'SBC_ENGINEERING_DATA_VAULT_DB';
const DB_VERSION = 1;

const STORE_INSPECTIONS = 'inspection_records';
const STORE_PROJECTS = 'project_files';
const STORE_OFFICIAL_REPORTS = 'official_reports';
const STORE_APP_CACHE = 'app_cache';

// LocalStorage keys to migrate and protect
export const LS_KEYS = {
  INSPECTIONS: 'sbc_inspector_history',
  PROJECTS: 'sbc_projects_dossiers',
  REPORTS: 'sbc_saved_reports_archive',
  FAV_CLAUSES: 'sbc_inspector_fav_clauses',
  FAV_OBS: 'sbc_inspector_fav_obs',
  SHOW_QUICK_CASES: 'sbc_show_quick_cases',
  NAV_EXPANDED: 'sbc_nav_expanded',
  APP_LANGUAGE: 'sbc_app_language',
};

let dbPromise: Promise<IDBDatabase> | null = null;

/**
 * Open or create IndexedDB connection
 */
export function openDataVaultDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not supported in this environment'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
      const db = (event.target as IDBOpenDBRequest).result;

      if (!db.objectStoreNames.contains(STORE_INSPECTIONS)) {
        db.createObjectStore(STORE_INSPECTIONS, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORE_OFFICIAL_REPORTS)) {
        db.createObjectStore(STORE_OFFICIAL_REPORTS, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORE_APP_CACHE)) {
        db.createObjectStore(STORE_APP_CACHE, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });

  return dbPromise;
}

// -------------------------------------------------------------
// Safe LocalStorage Set with Quota Overflow Protection
// -------------------------------------------------------------
export function safeLocalStorageSet(key: string, value: string): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;

  try {
    localStorage.setItem(key, value);
    return true;
  } catch (err: any) {
    const isQuotaError =
      err &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22 ||
        err.code === 1014);

    if (isQuotaError) {
      console.warn(`[DataVault] LocalStorage quota exceeded when writing ${key}. Cleaning up heavy caches.`);

      // Remove large keys to immediately release space
      try {
        localStorage.removeItem(LS_KEYS.INSPECTIONS);
        localStorage.removeItem(LS_KEYS.PROJECTS);
        localStorage.removeItem(LS_KEYS.REPORTS);
      } catch {
        // ignore
      }

      // Try setting again once quota is relieved
      try {
        localStorage.setItem(key, value);
        return true;
      } catch {
        // If still fails, store in IndexedDB key-value cache
        setVaultCache(key, value).catch(() => {});
        return false;
      }
    }
    return false;
  }
}

export function safeLocalStorageGet(key: string): string | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

// Key-Value Cache in IndexedDB for overflow
export async function setVaultCache(key: string, value: any): Promise<void> {
  try {
    const db = await openDataVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_APP_CACHE], 'readwrite');
      const store = tx.objectStore(STORE_APP_CACHE);
      store.put({ key, value, updatedAt: new Date().toISOString() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    console.warn('[DataVault] setVaultCache failed:', e);
  }
}

export async function getVaultCache(key: string): Promise<any | null> {
  try {
    const db = await openDataVaultDB();
    return new Promise((resolve) => {
      const tx = db.transaction([STORE_APP_CACHE], 'readonly');
      const store = tx.objectStore(STORE_APP_CACHE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

// -------------------------------------------------------------
// Inspection History Records Persistence
// -------------------------------------------------------------
export async function saveAllInspectionRecords(records: SavedInspectionRecord[]): Promise<void> {
  try {
    const db = await openDataVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_INSPECTIONS], 'readwrite');
      const store = tx.objectStore(STORE_INSPECTIONS);

      // Clear old and insert updated
      store.clear();
      for (const rec of records) {
        store.put(rec);
      }

      tx.oncomplete = () => {
        // Also keep a stripped down version in localStorage if small, or remove heavy base64
        syncStrippedInspectionHistory(records);
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('[DataVault] saveAllInspectionRecords failed, fallback:', err);
    syncStrippedInspectionHistory(records);
  }
}

export async function loadAllInspectionRecords(): Promise<SavedInspectionRecord[]> {
  try {
    const db = await openDataVaultDB();
    return new Promise((resolve) => {
      const tx = db.transaction([STORE_INSPECTIONS], 'readonly');
      const store = tx.objectStore(STORE_INSPECTIONS);
      const req = store.getAll();

      req.onsuccess = () => {
        const records = (req.result as SavedInspectionRecord[]) || [];
        if (records.length > 0) {
          // Sort descending by timestamp
          records.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
          resolve(records);
        } else {
          // Check localStorage fallback
          resolve(loadStrippedInspectionHistory());
        }
      };

      req.onerror = () => {
        resolve(loadStrippedInspectionHistory());
      };
    });
  } catch {
    return loadStrippedInspectionHistory();
  }
}

export async function deleteInspectionRecord(id: string): Promise<void> {
  try {
    const db = await openDataVaultDB();
    return new Promise((resolve) => {
      const tx = db.transaction([STORE_INSPECTIONS], 'readwrite');
      const store = tx.objectStore(STORE_INSPECTIONS);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

function syncStrippedInspectionHistory(records: SavedInspectionRecord[]) {
  try {
    // Keep only latest 10 records and strip heavy image data to avoid quota crash
    const stripped = records.slice(0, 10).map((r) => ({
      ...r,
      imageUrl: r.imageUrl && r.imageUrl.length < 50000 ? r.imageUrl : '',
      result: r.result
        ? {
            ...r.result,
            imageUrl: r.result.imageUrl && r.result.imageUrl.length < 50000 ? r.result.imageUrl : '',
            annotatedImageUrl: '',
          }
        : undefined,
    }));
    safeLocalStorageSet(LS_KEYS.INSPECTIONS, JSON.stringify(stripped));
  } catch {
    // safe ignore
  }
}

function loadStrippedInspectionHistory(): SavedInspectionRecord[] {
  try {
    const saved = safeLocalStorageGet(LS_KEYS.INSPECTIONS);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

// -------------------------------------------------------------
// Project Files & Dossiers Persistence
// -------------------------------------------------------------
export async function saveAllProjectFiles(projects: ProjectFile[]): Promise<void> {
  try {
    const db = await openDataVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_PROJECTS], 'readwrite');
      const store = tx.objectStore(STORE_PROJECTS);

      store.clear();
      for (const p of projects) {
        store.put(p);
      }

      tx.oncomplete = () => {
        syncStrippedProjectFiles(projects);
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('[DataVault] saveAllProjectFiles failed, fallback:', err);
    syncStrippedProjectFiles(projects);
  }
}

export async function loadAllProjectFiles(): Promise<ProjectFile[]> {
  try {
    const db = await openDataVaultDB();
    return new Promise((resolve) => {
      const tx = db.transaction([STORE_PROJECTS], 'readonly');
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.getAll();

      req.onsuccess = () => {
        const projects = (req.result as ProjectFile[]) || [];
        if (projects.length > 0) {
          resolve(projects);
        } else {
          resolve(loadStrippedProjectFiles());
        }
      };

      req.onerror = () => {
        resolve(loadStrippedProjectFiles());
      };
    });
  } catch {
    return loadStrippedProjectFiles();
  }
}

function syncStrippedProjectFiles(projects: ProjectFile[]) {
  try {
    const stripped = projects.map((p) => ({
      ...p,
      activeBlueprintUrl: p.activeBlueprintUrl && p.activeBlueprintUrl.length < 50000 ? p.activeBlueprintUrl : '',
      inspectionHistory: (p.inspectionHistory || []).slice(0, 5).map((r) => ({
        ...r,
        imageUrl: '',
        result: undefined,
      })),
      rectificationLog: (p.rectificationLog || []).map((log) => ({
        ...log,
        beforeImageUrl: log.beforeImageUrl && log.beforeImageUrl.length < 50000 ? log.beforeImageUrl : '',
        afterImageUrl: log.afterImageUrl && log.afterImageUrl.length < 50000 ? log.afterImageUrl : '',
      })),
    }));
    safeLocalStorageSet(LS_KEYS.PROJECTS, JSON.stringify(stripped));
  } catch {
    // safe ignore
  }
}

function loadStrippedProjectFiles(): ProjectFile[] {
  try {
    const saved = safeLocalStorageGet(LS_KEYS.PROJECTS);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

// -------------------------------------------------------------
// Official Reports Archive Persistence
// -------------------------------------------------------------
export async function saveOfficialReportArchive(reportEntry: any): Promise<void> {
  try {
    const db = await openDataVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_OFFICIAL_REPORTS], 'readwrite');
      const store = tx.objectStore(STORE_OFFICIAL_REPORTS);
      store.put(reportEntry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('[DataVault] saveOfficialReportArchive failed:', err);
  }
}

export async function loadAllOfficialReports(): Promise<any[]> {
  try {
    const db = await openDataVaultDB();
    return new Promise((resolve) => {
      const tx = db.transaction([STORE_OFFICIAL_REPORTS], 'readonly');
      const store = tx.objectStore(STORE_OFFICIAL_REPORTS);
      const req = store.getAll();

      req.onsuccess = () => {
        const reports = (req.result as any[]) || [];
        if (reports.length > 0) {
          reports.sort((a, b) => new Date(b.savedAt || 0).getTime() - new Date(a.savedAt || 0).getTime());
          resolve(reports);
        } else {
          // Check localStorage fallback
          resolve(loadStrippedOfficialReports());
        }
      };

      req.onerror = () => {
        resolve(loadStrippedOfficialReports());
      };
    });
  } catch {
    return loadStrippedOfficialReports();
  }
}

function loadStrippedOfficialReports(): any[] {
  try {
    const saved = safeLocalStorageGet(LS_KEYS.REPORTS);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

// -------------------------------------------------------------
// Auto-Migration from LocalStorage on Startup
// -------------------------------------------------------------
export async function migrateLegacyLocalStorageData(): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    // 1. Check legacy inspection history
    const legacyHistory = safeLocalStorageGet(LS_KEYS.INSPECTIONS);
    if (legacyHistory) {
      try {
        const parsed = JSON.parse(legacyHistory);
        if (Array.isArray(parsed) && parsed.length > 0) {
          await saveAllInspectionRecords(parsed);
          console.log(`[DataVault] Migrated ${parsed.length} inspection records to IndexedDB.`);
        }
      } catch {
        // ignore
      }
    }

    // 2. Check legacy project dossiers
    const legacyProjects = safeLocalStorageGet(LS_KEYS.PROJECTS);
    if (legacyProjects) {
      try {
        const parsed = JSON.parse(legacyProjects);
        if (Array.isArray(parsed) && parsed.length > 0) {
          await saveAllProjectFiles(parsed);
          console.log(`[DataVault] Migrated ${parsed.length} project files to IndexedDB.`);
        }
      } catch {
        // ignore
      }
    }

    // 3. Check legacy reports archive
    const legacyReports = safeLocalStorageGet(LS_KEYS.REPORTS);
    if (legacyReports) {
      try {
        const parsed = JSON.parse(legacyReports);
        if (Array.isArray(parsed) && parsed.length > 0) {
          for (const rep of parsed) {
            await saveOfficialReportArchive(rep);
          }
          console.log(`[DataVault] Migrated ${parsed.length} reports to IndexedDB.`);
        }
      } catch {
        // ignore
      }
    }
  } catch (err) {
    console.warn('[DataVault] Migration error handled gracefully:', err);
  }
}

/**
 * Check storage health and estimate available storage
 */
export async function checkStorageHealth(): Promise<{
  isIndexedDbReady: boolean;
  quotaMb?: number;
  usageMb?: number;
  message: string;
}> {
  try {
    const db = await openDataVaultDB();
    let quotaMb: number | undefined;
    let usageMb: number | undefined;

    if (navigator && 'storage' in navigator && navigator.storage.estimate) {
      const estimate = await navigator.storage.estimate();
      if (estimate.quota) quotaMb = Math.round(estimate.quota / (1024 * 1024));
      if (estimate.usage) usageMb = Math.round((estimate.usage / (1024 * 1024)) * 10) / 10;
    }

    return {
      isIndexedDbReady: !!db,
      quotaMb,
      usageMb,
      message: 'قاعدة البيانات المحلية عالية السعة (IndexedDB) تعمل بكفاءة تامة وتستوعب الصور والبيانات الكبيرة.',
    };
  } catch (err: any) {
    return {
      isIndexedDbReady: false,
      message: err?.message || 'تعذر الاتصال بقاعدة البيانات المحلية',
    };
  }
}
