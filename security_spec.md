# Security Specification & Threat Model

## 1. Data Invariants
1. Every store document under `/stores/{userId}` and its subcollections (`barang`, `transaksi`, `pelanggan`, `pegawai`) is strictly isolated to the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. `id_barang` must match the document ID `{barangId}` and conform to `^[a-zA-Z0-9_\-]+$` (1–50 chars).
3. `nama_barang` must be a non-empty string (1–150 chars); prices (`harga_beli`, `harga_jual`, `harga_diskon`, `harga_lain`) and `poin` must be non-negative numbers; `persediaan`, `id_kategori`, `mindiskon`, `mindiskon2` must be valid integers (`persediaan >= 0`, `mindiskon >= 0`, `mindiskon2 >= 0`).
4. `ownerId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. `Transaksi` documents are locked once `status == 'completed'` (except voiding by owner via explicit `voidAction` if needed, or strictly immutable line items). Line items in `transaksi/{transaksiId}/items/{itemId}` require `existsAfter(/databases/$(database)/documents/stores/$(userId)/transaksi/$(transaksiId))` to prevent orphaned line items.
6. No blanket `allow list` or `allow read` without verifying owner identity (`isVerifiedOwner(userId)` AND `resource.data.ownerId == request.auth.uid`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read/List**: User B attempts `list` on `/stores/userA/barang`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Write**: User A with `email_verified: false` creates `/stores/userA/barang/8991001`. Expected: `PERMISSION_DENIED`.
3. **Identity Spoofing**: User A creates `barang` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection**: User A creates `barang` with extra ghost field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
5. **Resource Poisoning (ID)**: User A writes to `/stores/userA/barang/invalid!@#id` or >50 chars. Expected: `PERMISSION_DENIED`.
6. **Resource Poisoning (String)**: User A sets `nama_barang` to a 500-char string (>150). Expected: `PERMISSION_DENIED`.
7. **Timestamp Forgery**: User A sets `createdAt` to a client-chosen past date instead of `request.time`. Expected: `PERMISSION_DENIED`.
8. **Immutable Field Mutation**: User A updates `barang` and changes `ownerId` or `createdAt`. Expected: `PERMISSION_DENIED`.
9. **Value Poisoning**: User A updates `harga_jual` to `-5000` or string `"1000"`. Expected: `PERMISSION_DENIED`.
10. **Orphaned Line Item**: User A creates `/stores/userA/transaksi/tx_missing/items/item_1` without creating parent `tx_missing`. Expected: `PERMISSION_DENIED`.
11. **Terminal State Violation**: User A attempts to mutate `total` on a `completed` `transaksi` document. Expected: `PERMISSION_DENIED`.
12. **PII / Customer Cross-Access**: User B attempts `get` on `/stores/userA/pelanggan/cust_1`. Expected: `PERMISSION_DENIED`.
