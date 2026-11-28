# Bharat Design Firebase Security Specification

## 1. Data Invariants
1. **Default-Deny Catch-All:** All unspecified paths under `/databases/{database}/documents` are denied by default (`allow read, write: if false;`).
2. **Verified Email Identity Gate:** No user can create or mutate `/users/{userId}`, `/subscriptions/{subId}`, or `/wallet_transactions/{txId}` unless `request.auth != null && request.auth.token.email_verified == true`.
3. **No Self-Privilege Escalation:** Users registering in `/users/{userId}` MUST set `role == 'user'`, `status == 'active'`, `plan == 'free'`, and `planExpiresAt == 0`. Users CANNOT modify `role`, `status`, or `banReason` on update.
4. **PII Protection:** `/users/{userId}` contains `email`, `pinHash`, and `pinSalt`. Single-doc `get` is strictly limited to `request.auth.uid == userId` or `isAdmin()`. Collection `list` is strictly limited to `isBootstrappedAdmin()` (zero `get()`/`exists()` inside `allow list`).
5. **Banned/Blocked/Kicked Enforcement:** A user whose existing `/users/{userId}` document has `status != 'active'` cannot update their account or create new subscriptions/wallet entries.
6. **Atomic Subscription + Wallet Ledger:** Creating a `credit` entry in `/wallet_transactions/{txId}` requires `existsAfter(/databases/$(database)/documents/subscriptions/$(incoming().subscriptionId))` and a non-empty `razorpayPaymentId` + `amountInr > 0`. Regular users cannot edit or delete wallet ledger entries.
7. **Strict Server Timestamps & Immutable Ownership:** `createdAt == request.time` on create; `updatedAt == request.time` on update; `uid` / `userId` / `createdAt` are immutable once written.
8. **Size & Format Bounds:** Every document ID and plan ID matches `^[a-zA-Z0-9_\\-]+$` and `<= 128` chars; every string and numeric field enforces explicit bounds.
9. **Admin-Only Custom Plans & Plan Display Mode:** `/custom_plans/{planId}` and `/site_settings/{settingId}` store zero PII. Public reads (`get` / `list` on `/custom_plans`, `get` on `/site_settings`) allow storefront pricing & server-side checkout verification, while ALL `create`, `update`, and `delete` operations are strictly restricted to `isAdmin()` with strict field validation (`priceInr` in `1..100000`, `durationDays` in `1..3650`, `mode` in `['hybrid', 'custom_only', 'default_only']`).
10. **PII-Isolated Studio Feedback (`/feedback_entries/{feedbackId}`):** Only verified, non-banned users (`isEmailVerified()` and active account if profile exists) may create feedback bound to `request.auth.uid`, `request.auth.token.email`, `status == 'new'`, `adminReply == ''`, `tags.size() <= 4`, and `createdAt == request.time`. Reads (`get` and `list`) are strictly restricted to the feedback author (`userId == request.auth.uid`) or `isAdmin()` (`isBootstrappedAdmin()` for `list`). Only `isAdmin()` can transition `status` (`new` -> `reviewing`/`planned`/`shipped`) or write `adminReply`.
11. **Tamper-Proof 5-Minute Trial Ledger (`/trial_sessions/{userId}`):** Only an active, email-verified user matching `userId` may create `/trial_sessions/{userId}` ONCE, strictly enforcing `durationSeconds == 300`, `startedAt == request.time`, `updatedAt == request.time`, and `email == request.auth.token.email`. Users CANNOT `update` or `delete` their own `/trial_sessions/{userId}` document (only `isAdmin()` can update or delete it to reset a user's trial). Single-doc `get` is limited to owner or `isAdmin()`; `list` is limited strictly to `isBootstrappedAdmin()`.
12. **Admin-Only Intrusion & Tamper Alert Ledger (`/security_alerts/{alertId}`):** Verified users' security guards may `create` bounded `SecurityAlert` events bound strictly to their own `actorUid == request.auth.uid`, `actorEmail == request.auth.token.email`, `status == 'open'`, `adminNote == ''`, and `createdAt == request.time`. Regular users CANNOT `get`, `list`, `update`, or `delete` `/security_alerts` (strictly `isAdmin()` / `isBootstrappedAdmin()` for `list`).
13. **Owner-Isolated Cloud Projects (`/users/{userId}/projects/{projectId}`):** Only an active, email-verified user matching `userId` may create, update, list, or delete their own cloud design projects. `background` and `layers` are stored as native Firestore Maps and Lists (max 80 layers, bounded dimensions `64..8000`) with immutable `userId`/`projectId`/`createdAt` and server timestamps (`request.time`). Cross-user read/write is strictly denied.

## 2. The "Dirty Dozen+" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write** to `/users/u1` (`request.auth == null`).
2. **Unverified email registration:** `email_verified == false` trying to create `/users/u1`.
3. **Spoofed Admin email:** `request.auth.token.email == 'prodyutadhikari99@gmail.com'` with `email_verified == false` trying to list `/users`.
4. **Self-assigned Admin role:** User creates `/users/u1` with `role: 'admin'`.
5. **Self-assigned Free Pro on registration:** User creates `/users/u1` with `plan: 'pro_yearly'` or a custom plan ID.
6. **Shadow Ghost Field injection:** User creates `/users/u1` or Admin creates `/custom_plans/p1` with extra unknown field `isSuperUser: true`.
7. **Cross-user PII snooping:** Authenticated User A calls `getDoc(doc(db, 'users', 'userB'))` or `getDocs(collection(db, 'users'))`.
8. **Banned user self-unban:** Banned user updates `/users/u1` with `status: 'active'`.
9. **Spoofed timestamp:** User creates `/users/u1` or `/custom_plans/p1` with client timestamp `createdAt` instead of `request.time`.
10. **Orphaned/Fake Wallet Credit without Subscription:** User tries to insert `/wallet_transactions/tx1` with non-existent `subscriptionId` or `type: 'debit'`.
11. **User modifying Wallet Ledger:** Regular user tries to `update` or `delete` `/wallet_transactions/tx1`.
12. **Terminal Subscription tampering:** Regular user tries to modify a `revoked` subscription back to `active` or forge an oversized `id` (>128 chars).
13. **Non-admin Custom Plan tampering:** Regular verified user tries to create, update, or delete `/custom_plans/custom_free` or change `/site_settings/plans_config`.
14. **Invalid Custom Plan Bounds:** Admin or attacker attempts to create `/custom_plans/bad` with `priceInr: 0` or `durationDays: -5`.
15. **Cross-user Feedback Snooping:** User A tries to `get` or `list` `/feedback_entries` belonging to User B.
16. **Feedback Status / Reply Spoofing:** Regular verified user creates `/feedback_entries/fb1` with `status: 'shipped'` or `adminReply: 'Approved'` or tries to inject >4 or arbitrary `tags`.
17. **Trial Duration / Timestamp Forgery:** Regular user creates `/trial_sessions/u1` with `durationSeconds: 999999` or a future `startedAt`.
18. **User Self-Resetting Trial:** Regular user tries to `update` or `delete` `/trial_sessions/u1` after 5 minutes expire.
19. **Cross-user Trial Snooping:** Regular user tries to `get` `/trial_sessions/u2` or `list` `/trial_sessions`.
20. **Non-admin Security Alert Snooping:** Regular user or unauthenticated caller tries to `get` `/security_alerts/al1` or `list` `/security_alerts`.
21. **Non-admin Alert Tampering / Deletion:** Regular user tries to `update` (`status: 'resolved'`) or `delete` `/security_alerts/al1` to hide intrusion evidence.
22. **Forged Actor / Status on Alert Create:** Verified user tries to create `/security_alerts/al_fake` with `actorUid: 'victim_uid'` or pre-resolved `status: 'resolved'`.
23. **Cross-user Cloud Project Snooping:** User A tries to `get`, `list`, `create`, or `delete` `/users/u2/projects/proj_1`.
24. **Cloud Project Layer/Ownership Tampering:** Verified user creates `/users/u1/projects/proj_bad` with `userId: 'u2'` or `layers.size() > 80` or `layerCount != layers.size()`.
25. **Banned User Saving to Cloud:** Banned/blocked user attempts to `create` or `update` `/users/u1/projects/proj_1`.
