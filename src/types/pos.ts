export type ActiveTab = 'kasir' | 'barang' | 'histori' | 'laporan' | 'pelanggan' | 'pegawai';

export interface StoreProfile {
  store_name: string;
  store_address: string;
  store_code?: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Barang {
  id_barang: string;
  nama_barang: string;
  harga_beli: number;
  satuan: string;
  harga_diskon: number; // Harga Kulak
  harga_jual: number;   // Harga Ecer
  harga_lain: number;   // Harga Karton
  id_kategori: number;
  persediaan: number;
  balance: number;
  mindiskon: number;    // Min qty Harga Kulak
  mindiskon2: number;   // Min qty Harga Karton
  poin: number;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TierHarga = 'ecer' | 'kulak' | 'karton';

export interface CartItem {
  barang: Barang;
  qty: number;
  harga_satuan: number;
  tier_harga: TierHarga;
  subtotal: number;
  lock_tier?: boolean;
}

export interface Transaksi {
  id_transaksi: string;
  total: number;
  bayar: number;
  kembali: number;
  total_poin: number;
  jumlah_item: number;
  kasir_nama: string;
  pelanggan_id?: string;
  pelanggan_nama?: string;
  status: 'completed' | 'voided';
  ownerId: string;
  createdAt?: unknown;
}

export interface TransaksiItem {
  id_barang: string;
  nama_barang: string;
  qty: number;
  harga_satuan: number;
  tier_harga: TierHarga;
  subtotal: number;
  poin: number;
  ownerId: string;
  createdAt?: unknown;
}

export interface Pelanggan {
  id_pelanggan: string;
  nama: string;
  no_hp: string;
  poin: number;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Pegawai {
  id_pegawai: string;
  nama: string;
  jabatan: string;
  aktif: boolean;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type OperatorRole = 'admin' | 'kasir';

export interface Operator {
  username: string;
  nama: string;
  role: OperatorRole;
  passwordHash: string;
  authUid?: string;
  internalEmail?: string;
  aktif: boolean;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OperatorUidRecord {
  opUid: string;
  username: string;
  nama: string;
  role: OperatorRole;
  aktif: boolean;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreDirectoryEntry {
  store_code: string;
  store_name: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ActiveOperatorSession {
  username: string;
  nama: string;
  role: OperatorRole;
  source: 'google' | 'password';
  token?: string;
}
