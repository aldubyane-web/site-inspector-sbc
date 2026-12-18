# Firestore Security Specification — Smart Site Inspector

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`projects`, `inspections`, `blueprints`) belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. PII (`email`, `fullName`, `organizationName`, `licenseNumber`) is strictly isolated to `isOwner(userId)` — never readable by other authenticated users.
3. Every subcollection document requires the parent `/users/{userId}` document to exist (Master Gate) and enforces `ownerId == request.auth.uid == userId`.
4. All document IDs (`userId`, `projectId`, `inspectionId`, `blueprintId`) must match `^[a-zA-Z0-9_\-]+$` with length <= 128 on single-document operations (`get`, `create`, `update`, `delete`).
5. All timestamps (`createdAt`, `updatedAt`) are enforced against `request.time`, and `createdAt`, `uid`, and `ownerId` are immutable after creation.
6. Every string field enforces `.size() <= MAX` and `findingsSummary` enforces `.size() <= 50` with type validation.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Profile Read**: Read `/users/user_a` with `auth == null`.
2. **Cross-User PII Leak**: User B reads `/users/user_a` (PII isolation test).
3. **Unverified Email Write**: Authenticated user with `email_verified: false` creates `/users/user_a`.
4. **Identity Spoofing on Create**: User A writes `/users/user_a` with `uid: "user_b"`.
5. **Shadow / Ghost Field Injection**: User A creates `/users/user_a` with extra `isAdmin: true` field.
6. **Client Timestamp Forgery**: User A creates `/users/user_a` with backdated `createdAt`.
7. **Immutable Field Tampering**: User A updates `/users/user_a` changing `createdAt` or `uid`.
8. **Orphaned Subcollection Write**: User A creates `/users/user_a/projects/proj_1` before `/users/user_a` exists.
9. **ID Poisoning Attack**: User A creates `/users/user_a/projects/invalid$id!with*badchars`.
10. **Denial-of-Wallet Oversized String**: User A writes `executiveSummary` > 2000 characters.
11. **Unbounded Array Injection**: User A writes `findingsSummary` with 51 items or non-string element.
12. **Cross-Tenant List Scraping**: User B queries `list` on `/users/user_a/inspections`.
