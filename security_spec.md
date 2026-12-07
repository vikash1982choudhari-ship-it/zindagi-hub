# Zindagi Hub Firestore Security Specification

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every private document under `/users/{userId}` and its subcollections (`tasks`, `habits`, `expenses`, `notes`, `reminders`, `aiThreads`) can only be read or written when `request.auth.uid == userId` and `request.auth.token.email_verified == true`. Cross-user reads, queries, updates, and deletes are denied.
2. **Email Verification Gate**: All persistent reads and mutations on user workspaces and leaderboard writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Master Gate & Ownership Continuity**: Every subcollection document (`tasks`, `habits`, `expenses`, `notes`, `reminders`, `aiThreads`) verifies `userProfileExists(userId)` on `get`, `create`, and `update`, and locks `userId`, `id`, and `createdAt` as immutable fields after creation.
4. **No Shadow Fields & Strict Size Bounds**: Every `create` validates exact required and allowed keys (`hasAll` + `hasOnly`), type safety, enum values, ID regex (`^[a-zA-Z0-9_\-]+$`, max 128 chars), string lengths, bounded arrays (`completedDates <= 366`, `recentHistory <= 25`, `messages <= 60`), and `update` uses `affectedKeys().hasOnly(...)` inside action allowlists.
5. **Temporal Integrity**: `createdAt` and `updatedAt` must match `request.time` (server timestamp) at creation, and `updatedAt == request.time` on every update.
6. **Public Leaderboard Integrity**: `/leaderboard/{entryId}` stores only non-PII score data, restricts reads to signed-in users, forbids updates/deletes, binds `playerName` to the verified user's own `/users/{uid}` profile `playerName`, and enforces verified ownership (`userId == request.auth.uid`), per-game maximum scores (`quiz <= 3500`, `daily <= 600`, `memory <= 5000`, `math <= 3000`, `word <= 300`, `pattern <= 400`), and accuracy (`0..100`) bounds.

## 2. Dirty Dozen Adversarial Payloads (Verified Denied by Rules)
1. **Unauthenticated read/write**: Read `/users/uid1/tasks/t1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified email write**: Create `/users/uid1/tasks/t1` with `auth.uid == 'uid1'` and `email_verified == false` -> `PERMISSION_DENIED`.
3. **Cross-user get/list**: Read `/users/uid1/notes/n1` or list `/users/uid1/notes` as `uid2` -> `PERMISSION_DENIED`.
4. **Cross-user owner spoofing**: Create `/users/uid1/tasks/t1` as `uid1` with `userId: 'uid2'` -> `PERMISSION_DENIED`.
5. **Shadow / privilege escalation field**: Create `/users/uid1` with extra `isAdmin: true` or `role: 'admin'` -> `PERMISSION_DENIED`.
6. **Immutable field mutation**: Update `/users/uid1/tasks/t1` changing `createdAt` or `userId` -> `PERMISSION_DENIED`.
7. **Forged timestamp**: Create `/users/uid1/notes/n1` with client-supplied `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
8. **ID poisoning**: Create `/users/uid1/tasks/${'a'.repeat(300)}` -> `PERMISSION_DENIED`.
9. **Value poisoning / resource exhaustion**: Update `/users/uid1/notes/n1` with `content` length `> 8000` -> `PERMISSION_DENIED`.
10. **Invalid enum / negative expense**: Create `/users/uid1/expenses/e1` with `amount: -50` or `type: 'hack'` -> `PERMISSION_DENIED`.
11. **Leaderboard score tampering**: Create `/leaderboard/lb1` with `score: 999999` or `accuracy: 150` -> `PERMISSION_DENIED`.
12. **Leaderboard deletion/overwrite**: Attempt `update` or `delete` on `/leaderboard/lb1` -> `PERMISSION_DENIED`.
