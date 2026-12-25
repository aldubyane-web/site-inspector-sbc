// ============================================================
// Shared-Table Bridge — Inspector-side sync (additive module)
// ------------------------------------------------------------
// Maps a SavedInspectionRecord onto the shared "tasks" document
// and pushes it with upsertInspectorTask after the record has
// been saved locally exactly as before.
//
// Identity mapping (from the record's own existing fields):
//   - task_id    = record.id
//     (SavedInspectionRecord has no barcode/code field of its own,
//     so the shared identity falls back to the record id — the
//     same id the app already uses everywhere for this record.)
//   - project_id = record.projectId when present,
//                  otherwise BRIDGE_PROJECT_ID ('pmia').
//
// Field ownership: only inspector-owned fields are sent, under
// their existing names. progress_percent is never sent from
// here — it belongs to the Barcode app (the bridge core only
// initialises it to 0 when the shared document is first created).
//
// Fail-soft: every failure is swallowed into a console warning.
// The local save flow is never blocked or broken by the bridge.
// ============================================================

import type { SavedInspectionRecord } from '../types';
import { BRIDGE_PROJECT_ID } from './bridgeConfig';
import { upsertInspectorTask } from './tasksBridge';

// Firestore documents are limited to ~1 MiB. A very large inline
// data-URI photo would make the whole write fail, so in that case
// the (smaller) thumbnail is shared instead and the flag below
// records that the full image stayed local.
const MAX_SHARED_IMAGE_CHARS = 900_000;

export function mapRecordToBridgeFields(
  record: SavedInspectionRecord
): Record<string, unknown> {
  let imageUrl = record.imageUrl;
  let imageSharedAsThumbnail = false;
  if (imageUrl && imageUrl.length > MAX_SHARED_IMAGE_CHARS) {
    imageUrl = record.thumbnailUrl;
    imageSharedAsThumbnail = true;
  }

  const fields: Record<string, unknown> = {
    // Inspector-owned fields, under their existing names.
    title: record.title,
    projectName: record.projectName,
    location: record.location,
    elementType: record.elementType,
    elementCategoryLabel: record.elementCategoryLabel,
    complianceScore: record.complianceScore,
    overallStatus: record.overallStatus,
    status: record.status,
    timestamp: record.timestamp,
    dateFormatted: record.dateFormatted,
    imageUrl,
    thumbnailUrl: record.thumbnailUrl,
    gridReference: record.gridReference,
    latitude: record.latitude,
    longitude: record.longitude,
    locationName: record.locationName,
    engineerReviewStatus: record.engineerReviewStatus,
  };
  if (imageSharedAsThumbnail) {
    fields.imageSharedAsThumbnail = true;
  }
  return fields;
}

/** Push one locally-saved record to the shared table. Never throws. */
export async function syncInspectionRecordToBridge(
  record: SavedInspectionRecord
): Promise<void> {
  try {
    if (!record || !record.id) return;
    const result = await upsertInspectorTask({
      taskId: record.bridgeTaskId || record.id,
      projectId: record.projectId || BRIDGE_PROJECT_ID,
      fields: mapRecordToBridgeFields(record),
    });
    if (result.status === 'error') {
      console.warn('[Bridge] inspector task sync notice:', result.error);
    }
  } catch (e) {
    console.warn('[Bridge] inspector task sync failed silently:', e);
  }
}

/** Push a whole locally-saved history array. Fire-and-forget safe. */
export async function syncInspectionRecordsToBridge(
  records: SavedInspectionRecord[]
): Promise<void> {
  try {
    if (!Array.isArray(records)) return;
    for (const record of records) {
      await syncInspectionRecordToBridge(record);
    }
  } catch (e) {
    console.warn('[Bridge] inspector history sync failed silently:', e);
  }
}
