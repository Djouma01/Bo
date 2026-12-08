# Security Specification — MALI SCORE Firestore Rules

## 1. Data Invariants
1. `users/{userId}` can only be read, created, or updated by `request.auth.uid == userId` with a verified email (`email_verified == true`), and `uid`/`createdAt` are immutable after creation.
2. `users/{userId}/preferences/{prefId}` requires the parent `users/{userId}` document to exist (Master Gate), is readable/writable strictly by the owner, and caps `favoriteClubIds` and `favoriteCompetitionIds` arrays at 50 items max.
3. `live_cache/{cacheId}` and `competitions_catalog/{competitionId}` are public read-only sports feeds (`write: if false` for all clients; written exclusively by trusted Firebase Cloud Functions / Admin SDK).
4. `test/connection` allows single-document `get` only for SDK health verification and forbids all writes/lists.
5. `sponsors/{sponsorId}` exposes only active sponsors (`active == true`) to public `get`/`list` queries; full read and all create/update/delete operations are restricted to `isAdmin()` (`email_verified == true` and `email.lower() in ['coulibalydjouma@gmail.com', 'coulibalydjouma199@gmail.com']`), enforcing strict keys (`hasOnly`), `https://` URLs for `targetUrl`/`logoUrl`, bounded strings, integer priority `1..999`, and server timestamps (`request.time`).
6. `ad_slots/{slotId}` allows only `home_banner` and `news_inline`, public read when `isPublic == true`, and admin-only writes enforcing `network == 'adsterra'`, `https://` `scriptUrl`, and blocking `enabled == true` unless `publisherValidated == true` with both `zoneKey` and `scriptUrl`.
7. No client can inject shadow fields (`isAdmin`, `role`), spoof another user's `userId`, forge server timestamps (`request.time`), or query/list private user records.

## 2. Adversarial Payloads Blocked (Dirty Dozen + Ads)
1. Unauthenticated read on `/users/u1` -> DENIED.
2. Authenticated user `u2` reading `/users/u1` (cross-user PII read) -> DENIED.
3. Unverified user (`email_verified: false`) writing `/users/u1` or `/sponsors/s1` -> DENIED.
4. User profile creation with shadow field `{ isAdmin: true }` -> DENIED (`hasOnly` check).
5. User profile update attempting to mutate `uid` or `createdAt` -> DENIED.
6. Client timestamp spoofing (`createdAt != request.time`) -> DENIED.
7. Oversized `userId` or `sponsorId` path variable (> 128 chars or invalid chars) -> DENIED (`isValidId`).
8. Unbounded array injection (`favoriteClubIds.size() > 50`) in preferences -> DENIED.
9. Orphaned preferences write when parent `/users/{userId}` does not exist -> DENIED (`exists` Master Gate).
10. Non-admin user attempting to create, edit, activate, or delete `/sponsors/{id}` or `/ad_slots/{id}` -> DENIED (`isAdmin()`).
11. Sponsor payload containing `javascript:alert(1)` or `http://` in `targetUrl`/`logoUrl` -> DENIED (`^https://.+`).
12. Ad slot activation (`enabled: true`) while `publisherValidated: false` -> DENIED.
13. Public blanket `list` on `/sponsors` without `active == true` constraint -> DENIED.
