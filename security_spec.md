# Security Specification — MALI SCORE Firestore Rules

## 1. Data Invariants
1. `users/{userId}`, `users/{userId}/preferences/{prefId}`, `live_cache/{cacheId}`, `competitions_catalog/{competitionId}`, and `ad_slots/{slotId}` retain their existing rules without relaxation.
2. `sponsors/{sponsorId}` exposes only public showcase fields of active official partners (`active == true`) to public `get`/`list` queries; all writes require verified `isAdmin()` (`coulibalydjouma199@gmail.com`). Private billing/contract amounts and payment statuses are intentionally isolated in `partner_contracts/{partnerId}` and never stored on `sponsors`.
3. `partnership_requests/{requestId}` requires a verified Google Auth session (`request.auth != null`, `email_verified == true`, `sign_in_provider == 'google.com'`) for `create`, strictly with `status == 'pending'`, strict schema/length checks, `https://` optional `logoUrl`, and `createdAt == updatedAt == request.time`. `get`, `list`, `update`, and `delete` are strictly restricted to `isAdmin()` (`coulibalydjouma199@gmail.com`) so users/companies can never read or alter other companies' applications.
4. `partnership_offers/{offerId}` restricts document IDs to `['bronze', 'silver', 'gold']`, allows public `get`/`list` (`isPublic == true`), restricts `create`/`update` to `isAdmin()`, and forbids `delete`.
5. `partner_contracts/{partnerId}` stores `contractAmount` and `paymentStatus` (`unpaid | deposit_received | paid`) and allows `get`, `list`, `create`, `update`, and `delete` strictly to `isAdmin()`.
6. `partner_click_stats/{partnerId}` allows `get`, `list`, and `delete` strictly to `isAdmin()`. Public click tracking (`create`/`update`) requires the target `sponsors/{partnerId}` document to exist (`exists(...)`), validates `updatedAt == request.time`, and constrains updates strictly to incrementing either `websiteClicks` or `whatsappClicks` by `+1` per write.

## 2. Adversarial Payloads Blocked
1. Unauthenticated, anonymous, unverified-email, or non-Google (`sign_in_provider != 'google.com'`) `create` on `/partnership_requests/{id}` -> DENIED (`isVerifiedGoogleUser()`).
2. Unauthenticated or non-admin `get`/`list` on `/partnership_requests/{id}` -> DENIED (`isAdmin()`).
3. Signed-in Google application submitted with pre-approved `status: 'accepted'` -> DENIED (`incoming().status == 'pending'`).
4. Signed-in Google application with `logoUrl: 'javascript:alert(1)'` or `http://` -> DENIED.
5. Non-admin `get`/`list`/`write` on `/partner_contracts/{id}` -> DENIED (`isAdmin()`).
6. Non-admin `get`/`list` on `/partner_click_stats/{id}` -> DENIED (`isAdmin()`).
7. Forged click update jumping `websiteClicks` by `+1000` or modifying `sponsorId` -> DENIED (`+1` atomic step check).
8. Non-admin write on `/partnership_offers/gold` or `/sponsors/{id}` or `/ad_slots/{id}` -> DENIED (`isAdmin()`).
9. Shadow field injection (`hasOnly` check) or timestamp spoofing (`!= request.time`) on any collection -> DENIED.
