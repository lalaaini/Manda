# HanziFlow Firestore Security Specification (Phase 0)

## Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}/sync/profile`, `/users/{userId}/srs/{wordId}`, and `/users/{userId}/errors/{errorId}` MUST belong exclusively to `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. **Master Gate on Subcollections**: Writes to `/users/{userId}/srs/{wordId}` and `/users/{userId}/errors/{errorId}` require the parent `/users/{userId}/sync/profile` document to exist (`exists(...)` or `existsAfter(...)` for atomic batch writes).
3. **Immutable Ownership & Creation Timestamps**: `ownerId` and `createdAt` can never change after creation; `createdAt` and `updatedAt` MUST match `request.time`.
4. **Strict Volumetric & Schema Bounds**: All strings enforce `.size()` limits matching `firebase-blueprint.json`, all arrays enforce `.size() <= MAX` plus index-0 type/size checks, and all document IDs match `^[a-zA-Z0-9_\-]+$`.
5. **No Shadow Fields**: Both `create` (`hasAll` + `hasOnly`) and `update` (`affectedKeys().hasOnly(...)`) reject unexpected keys.

## The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: Read `/users/uidA/sync/profile` with `auth = null`.
2. **Cross-User Read**: User B reads `/users/uidA/sync/profile`.
3. **Unverified Email Write**: Authenticated user with `email_verified = false` writes `/users/uidA/sync/profile`.
4. **Identity Spoofing**: User A creates `/users/uidA/sync/profile` with `ownerId: "uidB"`.
5. **Shadow Field Injection**: User A creates or updates `/users/uidA/sync/profile` adding `"isAdmin": true`.
6. **Client Timestamp Forgery**: User A creates `/users/uidA/sync/profile` with a client-fabricated `createdAt` != `request.time`.
7. **Immutable Field Tampering**: User A updates `/users/uidA/sync/profile` changing `createdAt` or `ownerId`.
8. **ID Poisoning**: User A writes `/users/uidA/srs/invalid$id..with..slashes` or a 200-char ID.
9. **Resource Exhaustion (Oversized String)**: User A writes `lastActivityTitle` with 500 characters (`> 140`).
10. **Array Bomb**: User A writes `blockedPackages` with 25 entries (`> 20`) or non-string element `[123]`.
11. **Orphaned Subcollection Write**: User A writes `/users/uidA/srs/word1` when `/users/uidA/sync/profile` does not exist.
12. **Blanket List Query Bypass**: User B lists `/users/uidA/srs` or `/users/uidA/errors`.
