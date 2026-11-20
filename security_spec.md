# Bharat Design Firebase Security Specification

## 1. Data Invariants
1. **Default-Deny Catch-All:** All unspecified paths under `/databases/{database}/documents` are denied by default (`allow read, write: if false;`).
2. **Verified Email Identity Gate:** No user can create or mutate their `/users/{userId}`, `/subscriptions/{subId}`, or `/wallet_transactions/{txId}` documents unless `request.auth != null && request.auth.token.email_verified == true`.
3. **No Self-Privilege Escalation:** Users registering in `/users/{userId}` MUST set `role == 'user'`, `status == 'active'`, `plan == 'free'`, and `planExpiresAt == 0`. Users CANNOT modify `role`, `status`, or `banReason` on update.
4. **PII Protection:** `/users/{userId}` contains `email`, `pinHash`, and `pinSalt`. Single-doc `get` is strictly limited to `request.auth.uid == userId` or `isAdmin()`. Collection `list` is strictly limited to `isBootstrappedAdmin()` (zero `get()`/`exists()` inside `allow list`).
5. **Banned/Blocked/Kicked Enforcement:** A user whose existing `/users/{userId}` document has `status != 'active'` cannot update their account or create new subscriptions/wallet entries.
6. **Atomic Subscription + Wallet Ledger:** Creating a `credit` entry in `/wallet_transactions/{txId}` requires `existsAfter(/databases/$(database)/documents/subscriptions/$(incoming().subscriptionId))` and a non-empty `razorpayPaymentId` + `amountInr > 0`. Regular users cannot edit or delete wallet ledger entries.
7. **Strict Server Timestamps & Immutable Ownership:** `createdAt == request.time` on create; `updatedAt == request.time` on update; `uid` / `userId` / `createdAt` are immutable once written.
8. **Size & Format Bounds:** Every document ID matches `^[a-zA-Z0-9_\\-]+$` and `<= 128` chars; every string field enforces explicit `.size()` boundaries.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write** to `/users/u1` (`request.auth == null`).
2. **Unverified email registration:** `email_verified == false` trying to create `/users/u1`.
3. **Spoofed Admin email:** `request.auth.token.email == 'prodyutadhikari99@gmail.com'` with `email_verified == false` trying to list `/users`.
4. **Self-assigned Admin role:** User creates `/users/u1` with `role: 'admin'`.
5. **Self-assigned Free Pro on registration:** User creates `/users/u1` with `plan: 'pro_yearly'`.
6. **Shadow Ghost Field injection:** User creates `/users/u1` with extra key `isSuperUser: true`.
7. **Cross-user PII snooping:** Authenticated User A calls `getDoc(doc(db, 'users', 'userB'))` or `getDocs(collection(db, 'users'))`.
8. **Banned user self-unban:** Banned user updates `/users/u1` with `status: 'active'`.
9. **Spoofed timestamp:** User creates `/users/u1` with client timestamp `createdAt` instead of `request.time`.
10. **Orphaned/Fake Wallet Credit without Subscription:** User tries to insert `/wallet_transactions/tx1` with non-existent `subscriptionId` or `type: 'debit'`.
11. **User modifying Wallet Ledger:** Regular user tries to `update` or `delete` `/wallet_transactions/tx1`.
12. **Terminal Subscription tampering:** Regular user tries to modify a `revoked` subscription back to `active` or forge an oversized `id` (>128 chars).
