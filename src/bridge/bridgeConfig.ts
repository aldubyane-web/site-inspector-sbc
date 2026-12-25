// ============================================================
// Shared-Table Bridge — Configuration (additive module)
// ------------------------------------------------------------
// This module is part of the bridge layer that links the Site
// Inspector app and the Barcode Progress app through one shared
// Firestore collection ("tasks"). It is fully independent from
// each app's existing storage: removing the src/bridge folder
// and its call sites removes the bridge without touching any
// pre-existing behaviour.
//
// The firebaseConfig below identifies the Inspector's own
// Firebase project. Its apiKey is the dedicated "tasks-bridge-web"
// key created for this bridge in the same Cloud project: a public
// web key restricted to the Identity Toolkit + Cloud Firestore
// APIs and to the owner's own site referers only. It is NOT a
// privileged key; access control lives in Firestore rules.
// ============================================================

export const firebaseConfig = {
  projectId: 'isometric-research-xds98',
  appId: '1:26465457075:web:6bec417b717a300c9971c6',
  apiKey: 'AIzaSyDEpjQ72OcBptJruC0ilLqJAlg2U32rdeg',
  authDomain: 'isometric-research-xds98.firebaseapp.com',
  firestoreDatabaseId: 'ai-studio-6661d6db-a8ef-4f43-8e05-cf99c3a89f0c',
  storageBucket: 'isometric-research-xds98.firebasestorage.app',
  messagingSenderId: '26465457075',
};

/** Named (non-default) Firestore database used by the bridge. */
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

/** The single shared collection both apps read and write. */
export const TASKS_COLLECTION = 'tasks';

/** Shared project/location catalog (published by the Barcode app, read by the Inspector). */
export const CATALOG_COLLECTION = 'catalog';

/**
 * Default shared project identifier. Every bridged record carries
 * a project_id; apps that have their own current-project id use it,
 * and everything else falls back to this bridge project id.
 * A third app joins the bridge by using this same id scheme.
 */
export const BRIDGE_PROJECT_ID = 'pmia';

/**
 * Placeholder for the privileged ("strong") key.
 *
 * The user installs the real value himself, OUTSIDE the browser
 * bundle (server-side / secure store). A service-level or
 * privileged key must never be placed in this file or anywhere
 * in browser code: it would bypass Firestore security rules.
 * This constant is intentionally empty and is not used by any
 * running bridge code.
 */
export const STRONG_KEY_PLACEHOLDER = '';
