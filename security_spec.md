# CultivaTech Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership of Private Farm Workspace**: Every document under `/users/{userId}` and its subcollections (`farmConfig`, `coffeeDiagnoses`, `coffeeHarvests`, `ricePlots`, `riceHarvests`, `cacaoLots`, `cacaoHarvests`, `cacaoDiagnoses`, `cacaoManagement`, `events`, `economicRecords`, `carbonRecords`, `assistantMessages`, `assistantSavedChats`) belongs strictly to `userId` (`request.auth.uid == userId` and `ownerId == request.auth.uid`), with verified email (`request.auth.token.email_verified == true`).
2. **PII Isolation**: User emails (`users/{userId}`), buyer names, and buyer phone numbers (`marketplaceOrders/{orderId}`) are never readable by unrelated users. Only the profile owner can read `users/{userId}`, and only the buyer or seller can read `marketplaceOrders/{orderId}`.
3. **Marketplace Product Integrity**: Only the seller (`sellerId == request.auth.uid`) can create, edit, or delete a `marketplaceProducts/{productId}` document. Buyers can only decrement `stock` atomically when placing an order. Inactive products (`isActive == false`) are readable only by their seller.
4. **Atomic Order Placement & State Machine**: A `marketplaceOrders/{orderId}` document can only be created with `status == 'pending'`, `buyerId == request.auth.uid`, `sellerId != request.auth.uid`, referencing an existing active product whose stock decreases atomically in the same transaction (`getAfter`). Orders in terminal states (`delivered`, `cancelled`) are immutable.
5. **Immutable Audit & Temporal Integrity**: `createdAt`, `updatedAt`, `ownerId`, `sellerId`, `buyerId`, and `userId` cannot be forged or mutated. Timestamps must equal `request.time`.
6. **Bounded Payloads & Valid IDs**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and every string/list field is strictly bounded in size.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Farm Write**: User B writes to `/users/userA/ricePlots/plot1` with `ownerId: "userA"` -> `PERMISSION_DENIED`.
2. **Ghost Field / Shadow Update**: Authenticated owner adds `"isAdmin": true` or `"verifiedSeller": true` when creating/updating `marketplaceProducts` -> `PERMISSION_DENIED`.
3. **Unverified Email Bypass**: User with `email_verified: false` attempts to create a `farmConfig` or `marketplaceProduct` -> `PERMISSION_DENIED`.
4. **ID Poisoning**: Owner attempts to create `/users/userA/events/${"x".repeat(200)}` or `/marketplaceProducts/bad$id` -> `PERMISSION_DENIED`.
5. **Unscoped Marketplace Order Read (PII Leak)**: User C calls `get` or `list` on `/marketplaceOrders` without matching `buyerId` or `sellerId` -> `PERMISSION_DENIED`.
6. **Self-Purchase Exploit**: Seller creates a `marketplaceOrder` with `buyerId == sellerId` -> `PERMISSION_DENIED`.
7. **Orphan Order Without Stock Decrement**: Buyer creates a `marketplaceOrder` for `quantity: 5` without atomically decrementing `marketplaceProducts/{productId}.stock` in the same batch -> `PERMISSION_DENIED`.
8. **Order Price / Commission Tampering**: Buyer creates a `marketplaceOrder` with `total: 0` or negative `price` or `commission < 0` -> `PERMISSION_DENIED`.
9. **Terminal State Resurrection**: Seller tries to update a `delivered` or `cancelled` order back to `pending` -> `PERMISSION_DENIED`.
10. **Buyer Unauthorized Confirmation**: Buyer attempts to update `marketplaceOrders/{orderId}` from `pending` to `confirmed` or `delivered` -> `PERMISSION_DENIED`.
11. **Seller Field Hijack by Buyer**: Non-seller attempts to update `price` or `name` on `marketplaceProducts/{productId}` -> `PERMISSION_DENIED`.
12. **Client-Forged Timestamp / Immortal Field Mutation**: User creates a record with a backdated `createdAt` or mutates `ownerId`/`createdAt` on update -> `PERMISSION_DENIED`.
