// Security Rules Verification Specification for Dirty Dozen Payloads
export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Cross-tenant list on barang',
    path: '/stores/userA/barang',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unverified email write',
    path: '/stores/userA/barang/8991001',
    auth: { uid: 'userA', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Identity spoofing ownerId',
    path: '/stores/userA/barang/8991001',
    payload: { id_barang: '8991001', ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Shadow field injection',
    path: '/stores/userA/barang/8991001',
    payload: { id_barang: '8991001', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Invalid barangId format',
    path: '/stores/userA/barang/invalid!@#id',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Oversized nama_barang > 150 chars',
    path: '/stores/userA/barang/8991001',
    payload: { nama_barang: 'A'.repeat(151) },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Forged createdAt timestamp',
    path: '/stores/userA/barang/8991001',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Mutating immutable ownerId or createdAt',
    path: '/stores/userA/barang/8991001',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Negative price value poisoning',
    path: '/stores/userA/barang/8991001',
    payload: { harga_jual: -5000 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Orphaned TransaksiItem without parent Transaksi',
    path: '/stores/userA/transaksi/tx_missing/items/item_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Mutating total on completed Transaksi',
    path: '/stores/userA/transaksi/tx_1',
    operation: 'update',
    payload: { total: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Cross-tenant read on pelanggan PII',
    path: '/stores/userA/pelanggan/cust_1',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
