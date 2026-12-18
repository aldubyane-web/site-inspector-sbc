/**
 * Security Rules Specification Verification Matrix (Payload-First TDD)
 * Validates the 12 adversarial "Dirty Dozen" payloads against firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Profile Read',
    operation: 'get',
    path: '/users/user_a',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-User PII Read',
    operation: 'get',
    path: '/users/user_a',
    auth: { uid: 'user_b', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Create',
    operation: 'create',
    path: '/users/user_a',
    auth: { uid: 'user_a', email_verified: false },
    payload: { uid: 'user_a', fullName: 'Test', email: 'a@b.com', provider: 'password', acceptedPrivacyPolicy: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: '/users/user_a',
    auth: { uid: 'user_a', email_verified: true },
    payload: { uid: 'user_b', fullName: 'Spoof', email: 'a@b.com', provider: 'google', acceptedPrivacyPolicy: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow Ghost Field Injection',
    operation: 'create',
    path: '/users/user_a',
    auth: { uid: 'user_a', email_verified: true },
    payload: { uid: 'user_a', fullName: 'Test', email: 'a@b.com', provider: 'google', acceptedPrivacyPolicy: true, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/users/user_a',
    auth: { uid: 'user_a', email_verified: true },
    payload: { uid: 'user_a', fullName: 'Test', email: 'a@b.com', provider: 'google', acceptedPrivacyPolicy: true, createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immutable UID Tampering on Update',
    operation: 'update',
    path: '/users/user_a',
    auth: { uid: 'user_a', email_verified: true },
    payload: { uid: 'user_b', fullName: 'Updated' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphaned Subcollection Project Create',
    operation: 'create',
    path: '/users/nonexistent_user/projects/proj_1',
    auth: { uid: 'nonexistent_user', email_verified: true },
    payload: { ownerId: 'nonexistent_user', projectName: 'Orphan' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'ID Poisoning on Project Create',
    operation: 'create',
    path: '/users/user_a/projects/bad$id!chars',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', projectName: 'Bad ID' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Oversized String Denial-of-Wallet',
    operation: 'create',
    path: '/users/user_a/inspections/insp_1',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', title: 'Test', executiveSummary: 'A'.repeat(2500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unbounded Array Injection',
    operation: 'create',
    path: '/users/user_a/inspections/insp_2',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', title: 'Test', findingsSummary: Array.from({ length: 51 }, (_, i) => `DEF-${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-Tenant List Scraping',
    operation: 'list',
    path: '/users/user_a/inspections',
    auth: { uid: 'user_b', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
