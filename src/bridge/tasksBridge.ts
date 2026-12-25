// ============================================================
// Shared-Table Bridge — Core (additive module, identical in both apps)
// ------------------------------------------------------------
// Links the Site Inspector app and the Barcode Progress app
// through ONE shared Firestore collection: "tasks".
//
// Identity scheme (shared by both apps):
//   - Document id  = task_id
//   - project_id   = the acting app's current project id,
//                    or BRIDGE_PROJECT_ID ('pmia') as fallback.
//
// Field ownership:
//   - The Inspector owns the inspection fields (photo, report
//     data) and writes them with a MERGE write.
//   - The Barcode app owns progress_percent ONLY, and writes it
//     with a partial updateDoc that touches progress_percent and
//     updated_at — never the photo or the report.
//   - updated_at is written by whoever writes, via serverTimestamp.
//
// Safety rules enforced here:
//   - Partial updates only on the progress path; no whole-record
//     upserts built from partial local state.
//   - updateProgressOnly NEVER creates a document: an unknown
//     task_id returns { status: 'not_found' }.
//   - Every function catches its own errors and returns a status
//     object; nothing here throws into the host app, so the
//     bridge fails soft and silently beside the existing flows.
// ============================================================

import { initializeApp, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore';
import {
  firebaseConfig,
  FIRESTORE_DATABASE_ID,
  TASKS_COLLECTION,
  CATALOG_COLLECTION,
  BRIDGE_PROJECT_ID,
} from './bridgeConfig';

export type BridgeStatus = 'ok' | 'not_found' | 'error';

export interface BridgeResult {
  status: BridgeStatus;
  error?: string;
}

export interface SharedTask {
  project_id: string;
  task_id: string;
  progress_percent?: number;
  updated_at?: Timestamp | null;
  [key: string]: unknown;
}

// A dedicated named Firebase app instance keeps the bridge fully
// isolated from any Firebase usage inside the host apps.
const BRIDGE_APP_NAME = 'tasks-bridge';

let bridgeApp: FirebaseApp | null = null;
let bridgeDb: Firestore | null = null;
let bridgeAuth: Auth | null = null;
let bridgeAuthPromise: Promise<boolean> | null = null;

function getBridgeApp(): FirebaseApp | null {
  try {
    if (!bridgeApp) {
      try {
        bridgeApp = getApp(BRIDGE_APP_NAME);
      } catch {
        bridgeApp = initializeApp(firebaseConfig, BRIDGE_APP_NAME);
      }
    }
    return bridgeApp;
  } catch {
    return null;
  }
}

function getBridgeDb(): Firestore | null {
  try {
    if (!bridgeDb) {
      const app = getBridgeApp();
      if (!app) return null;
      bridgeDb = getFirestore(app, FIRESTORE_DATABASE_ID);
    }
    return bridgeDb;
  } catch {
    return null;
  }
}

// The shared database's rules require an authenticated caller.
// The bridge signs in anonymously on its own isolated app instance
// (never touching the host app's own auth), once, lazily, and fails
// soft if sign-in is unavailable.
async function ensureBridgeAuth(): Promise<boolean> {
  try {
    if (!bridgeAuthPromise) {
      bridgeAuthPromise = (async () => {
        const app = getBridgeApp();
        if (!app) return false;
        if (!bridgeAuth) bridgeAuth = getAuth(app);
        if (bridgeAuth.currentUser) return true;
        await signInAnonymously(bridgeAuth);
        return true;
      })().catch(() => false);
    }
    return await bridgeAuthPromise;
  } catch {
    return false;
  }
}

function errorText(e: unknown): string {
  if (e instanceof Error) return e.message;
  try {
    return String(e);
  } catch {
    return 'unknown-error';
  }
}

/** Drop undefined values (Firestore rejects them) from a payload. */
function cleanFields(fields: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

// ------------------------------------------------------------
// Inspector side: merge-write of inspector-owned fields.
// - Creates the shared document when it does not exist yet, and
//   only then initialises progress_percent to 0.
// - On later writes, progress_percent is never included, so a
//   re-save from the Inspector can never reset progress reported
//   by the Barcode app.
// ------------------------------------------------------------
export interface InspectorTaskInput {
  taskId: string;
  projectId?: string;
  /** Inspector-owned fields, under their existing names. */
  fields: Record<string, unknown>;
}

export async function upsertInspectorTask(
  input: InspectorTaskInput
): Promise<BridgeResult> {
  try {
    const db = getBridgeDb();
    if (!db || !input.taskId) {
      return { status: 'error', error: 'bridge-unavailable' };
    }
    if (!(await ensureBridgeAuth())) {
      return { status: 'error', error: 'bridge-auth-failed' };
    }
    const ref = doc(db, TASKS_COLLECTION, input.taskId);
    const existing = await getDoc(ref);
    const payload: Record<string, unknown> = {
      ...cleanFields(input.fields),
      project_id: input.projectId || BRIDGE_PROJECT_ID,
      task_id: input.taskId,
      updated_at: serverTimestamp(),
    };
    if (!existing.exists()) {
      payload.progress_percent = 0;
    }
    await setDoc(ref, payload, { merge: true });
    return { status: 'ok' };
  } catch (e) {
    return { status: 'error', error: errorText(e) };
  }
}

// ------------------------------------------------------------
// Barcode side: partial progress update ONLY.
// Touches progress_percent and updated_at, nothing else.
// Never creates a document: unknown task_id -> 'not_found'.
// Repeating the same update is safe (idempotent).
// ------------------------------------------------------------
export async function updateProgressOnly(
  taskId: string,
  percent: number
): Promise<BridgeResult> {
  try {
    const db = getBridgeDb();
    if (!db || !taskId) {
      return { status: 'error', error: 'bridge-unavailable' };
    }
    if (!(await ensureBridgeAuth())) {
      return { status: 'error', error: 'bridge-auth-failed' };
    }
    const ref = doc(db, TASKS_COLLECTION, taskId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { status: 'not_found' };
    }
    await updateDoc(ref, {
      progress_percent: percent,
      updated_at: serverTimestamp(),
    });
    return { status: 'ok' };
  } catch (e) {
    return { status: 'error', error: errorText(e) };
  }
}

// ------------------------------------------------------------
// Reads for the joint project board.
// ------------------------------------------------------------
export async function getTask(
  taskId: string
): Promise<BridgeResult & { task?: SharedTask }> {
  try {
    const db = getBridgeDb();
    if (!db || !taskId) {
      return { status: 'error', error: 'bridge-unavailable' };
    }
    if (!(await ensureBridgeAuth())) {
      return { status: 'error', error: 'bridge-auth-failed' };
    }
    const snap = await getDoc(doc(db, TASKS_COLLECTION, taskId));
    if (!snap.exists()) {
      return { status: 'not_found' };
    }
    return { status: 'ok', task: snap.data() as SharedTask };
  } catch (e) {
    return { status: 'error', error: errorText(e) };
  }
}

export async function listTasks(
  projectId: string
): Promise<BridgeResult & { tasks?: SharedTask[] }> {
  try {
    const db = getBridgeDb();
    if (!db) {
      return { status: 'error', error: 'bridge-unavailable' };
    }
    if (!(await ensureBridgeAuth())) {
      return { status: 'error', error: 'bridge-auth-failed' };
    }
    const q = query(
      collection(db, TASKS_COLLECTION),
      where('project_id', '==', projectId)
    );
    const snap = await getDocs(q);
    const tasks = snap.docs.map((d) => d.data() as SharedTask);
    tasks.sort((a, b) => {
      const ta = a.updated_at?.toMillis?.() ?? 0;
      const tb = b.updated_at?.toMillis?.() ?? 0;
      return tb - ta;
    });
    return { status: 'ok', tasks };
  } catch (e) {
    return { status: 'error', error: errorText(e) };
  }
}

/**
 * Read every shared task regardless of project_id.
 * Used by the joint project board so tasks written under any of
 * the Inspector's own project ids appear beside the ones written
 * under the default bridge project id.
 */
export async function listAllTasks(): Promise<
  BridgeResult & { tasks?: SharedTask[] }
> {
  try {
    const db = getBridgeDb();
    if (!db) {
      return { status: 'error', error: 'bridge-unavailable' };
    }
    if (!(await ensureBridgeAuth())) {
      return { status: 'error', error: 'bridge-auth-failed' };
    }
    const snap = await getDocs(collection(db, TASKS_COLLECTION));
    const tasks = snap.docs.map((d) => d.data() as SharedTask);
    tasks.sort((a, b) => {
      const ta = a.updated_at?.toMillis?.() ?? 0;
      const tb = b.updated_at?.toMillis?.() ?? 0;
      return tb - ta;
    });
    return { status: 'ok', tasks };
  } catch (e) {
    return { status: 'error', error: errorText(e) };
  }
}

// ------------------------------------------------------------
// Shared catalog: the Barcode app publishes its project/location
// catalog (the airport locations and their barcodes) here, and
// the Inspector reads it so both apps offer the SAME projects and
// items. One document per project in the "catalog" collection.
// ------------------------------------------------------------
export interface SharedCatalogLocation {
  barcode: string;
  name_ar: string;
  name_en?: string;
  zone?: string;
  floor?: string;
  category?: string;
  progress?: number;
}

export interface SharedCatalog {
  project_id: string;
  project_name: string;
  locations: SharedCatalogLocation[];
}

/** Publish (merge) the shared catalog for a project. Never throws. */
export async function publishSharedCatalog(
  catalog: SharedCatalog & { source?: string }
): Promise<BridgeResult> {
  try {
    const db = getBridgeDb();
    if (!db) return { status: 'error', error: 'bridge-db-unavailable' };
    if (!(await ensureBridgeAuth())) return { status: 'error', error: 'bridge-auth-failed' };
    await setDoc(
      doc(db, CATALOG_COLLECTION, catalog.project_id),
      { ...catalog, updated_at: serverTimestamp() },
      { merge: true }
    );
    return { status: 'ok' };
  } catch (e) {
    return { status: 'error', error: errorText(e) };
  }
}

/** Read the shared catalog for a project (null when absent). Never throws. */
export async function fetchSharedCatalog(
  projectId: string = BRIDGE_PROJECT_ID
): Promise<SharedCatalog | null> {
  try {
    const db = getBridgeDb();
    if (!db) return null;
    if (!(await ensureBridgeAuth())) return null;
    const snap = await getDoc(doc(db, CATALOG_COLLECTION, projectId));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    return {
      project_id: (d.project_id as string) || projectId,
      project_name: (d.project_name as string) || '',
      locations: Array.isArray(d.locations) ? (d.locations as SharedCatalogLocation[]) : [],
    };
  } catch {
    return null;
  }
}
