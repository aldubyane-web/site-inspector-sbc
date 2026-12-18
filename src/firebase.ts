// Local-only mode: Firebase & Firestore are completely disabled.
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export const isFirebaseConfigured = false;
export const app = null;
export const db = null;
export const auth = null;
export const googleProvider = null;

export function handleFirestoreError(
  _error: unknown,
  _operationType: OperationType,
  _path: string | null
): void {
  // No-op in local demo storage mode.
}
