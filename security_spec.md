# Dukaan Dost — Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Owner Isolation**: Every document in `/users/{userId}`, `/users/{userId}/items/{itemId}`, `/users/{userId}/transactions/{txId}`, and `/users/{userId}/messages/{msgId}` belongs exclusively to `userId == request.auth.uid`. Cross-tenant reads and writes are forbidden.
2. **Master Gate Parent Existence**: No subcollection item, transaction, or message can be created, updated, or deleted unless the parent `/users/{userId}` shop profile exists.
3. **Verified Identity**: Every write requires `request.auth != null && request.auth.token.email_verified == true`.
4. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, and `createdAt` can never change after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Append-Only Ledger & Chat**: `transactions` and `messages` are immutable once created (`allow update, delete: if false`).
6. **Terminal State Lock**: Once an `InventoryItem` reaches `status == 'archived'`, no further updates are permitted.
7. **Zero Shadow Fields**: Strict `keys().hasAll()` + `keys().hasOnly()` on create and explicit `affectedKeys().hasOnly()` action branches on update block all unapproved fields.

## 2. The "Dirty Dozen" Hostile Payloads
1. **Unauthenticated Read** (`GET /users/uidA/items/item1` with `auth = null`) -> `PERMISSION_DENIED`.
2. **Cross-Tenant Profile Read (PII Leak)** (`GET /users/uidA` signed in as `uidB`) -> `PERMISSION_DENIED`.
3. **Blanket Users List Scrape** (`LIST /users` signed in as `uidA`) -> `PERMISSION_DENIED`.
4. **Cross-Tenant Subcollection List** (`LIST /users/uidA/items` signed in as `uidB`) -> `PERMISSION_DENIED`.
5. **Unverified Email Write** (`CREATE /users/uidA` with `email_verified = false`) -> `PERMISSION_DENIED`.
6. **Identity Spoofing on Create** (`CREATE /users/uidA/items/i1` with `ownerId: "uidB"`) -> `PERMISSION_DENIED`.
7. **Shadow / Ghost Field Injection** (`CREATE /users/uidA` with extra `isAdmin: true`) -> `PERMISSION_DENIED`.
8. **Client-Spoofed Timestamp** (`CREATE /users/uidA/items/i1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`) -> `PERMISSION_DENIED`.
9. **ID Poisoning (Oversized / Malformed Doc ID)** (`CREATE /users/uidA/items/bad$id!...` > 128 chars) -> `PERMISSION_DENIED`.
10. **Value Poisoning on Update** (`UPDATE /users/uidA/items/i1` setting `discountPercent: 999` or `quantity: "hacked"`) -> `PERMISSION_DENIED`.
11. **Immutable Owner Tampering** (`UPDATE /users/uidA/items/i1` changing `ownerId` or `createdAt`) -> `PERMISSION_DENIED`.
12. **Terminal Archived Item Mutation & Transaction Tampering** (`UPDATE` on archived item or `UPDATE /users/uidA/transactions/tx1`) -> `PERMISSION_DENIED`.
