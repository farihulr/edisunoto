import type { Barang, TierHarga } from '../types/pos';

// Synchronized verbatim with firebase-blueprint.json
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const MAX_BARANG_ID_LEN = 50;
export const MAX_SHORT_ID_LEN = 64;
export const MAX_NAMA_BARANG_LEN = 150;
export const MAX_SATUAN_LEN = 50;
export const MAX_KASIR_NAMA_LEN = 100;
export const MAX_PELANGGAN_NAMA_LEN = 120;
export const MAX_NO_HP_LEN = 30;
export const MAX_JABATAN_LEN = 60;
export const MAX_STORE_NAME_LEN = 120;
export const MAX_STORE_ADDRESS_LEN = 200;
export const OPERATOR_USERNAME_PATTERN = /^[a-zA-Z0-9_.-]+$/;
export const STORE_CODE_PATTERN = /^[a-z0-9_-]+$/;
export const MIN_STORE_CODE_LEN = 3;
export const MAX_STORE_CODE_LEN = 40;
export const MIN_USERNAME_LEN = 3;
export const MAX_USERNAME_LEN = 40;
export const MIN_PASSWORD_LEN = 6;
export const MAX_PASSWORD_LEN = 100;

export function sanitizeId(raw: string): string {
  return raw.trim().replace(/\s+/g, '-').replace(/[^a-zA-Z0-9_-]/g, '');
}

export function sanitizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');
}

export function sanitizeStoreCode(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '');
}

export function buildOperatorInternalEmail(username: string, storeCode: string): string {
  const cleanUser = sanitizeUsername(username);
  const cleanCode = sanitizeStoreCode(storeCode);
  return `${cleanUser}.${cleanCode}@operator.kasirku.local`;
}

export function validateBarangInput(input: {
  id_barang: string;
  nama_barang: string;
  satuan: string;
  harga_beli: number;
  harga_jual: number;
  harga_diskon: number;
  harga_lain: number;
  id_kategori: number;
  persediaan: number;
  balance: number;
  mindiskon: number;
  mindiskon2: number;
  poin: number;
}): string | null {
  const id = input.id_barang.trim();
  if (!id || id.length > MAX_BARANG_ID_LEN || !ID_PATTERN.test(id)) {
    return `Barcode/ID Barang harus 1–${MAX_BARANG_ID_LEN} karakter (huruf, angka, - atau _).`;
  }
  const nama = input.nama_barang.trim();
  if (!nama || nama.length > MAX_NAMA_BARANG_LEN) {
    return `Nama Barang wajib diisi (maksimal ${MAX_NAMA_BARANG_LEN} karakter).`;
  }
  if (input.satuan.trim().length > MAX_SATUAN_LEN) {
    return `Satuan maksimal ${MAX_SATUAN_LEN} karakter.`;
  }
  if (
    input.harga_beli < 0 ||
    input.harga_jual < 0 ||
    input.harga_diskon < 0 ||
    input.harga_lain < 0 ||
    input.poin < 0
  ) {
    return 'Harga dan poin tidak boleh bernilai negatif.';
  }
  if (
    !Number.isInteger(input.id_kategori) ||
    input.id_kategori < 0 ||
    !Number.isInteger(input.persediaan) ||
    input.persediaan < 0 ||
    !Number.isInteger(input.balance) ||
    !Number.isInteger(input.mindiskon) ||
    input.mindiskon < 0 ||
    !Number.isInteger(input.mindiskon2) ||
    input.mindiskon2 < 0
  ) {
    return 'Kategori, persediaan, balance, dan minimal diskon harus berupa bilangan bulat valid.';
  }
  return null;
}

export function resolvePriceTier(
  barang: Barang,
  qty: number
): { price: number; tier: TierHarga } {
  if (barang.mindiskon2 > 0 && qty >= barang.mindiskon2 && barang.harga_lain > 0) {
    return { price: barang.harga_lain, tier: 'karton' };
  }
  if (barang.mindiskon > 0 && qty >= barang.mindiskon && barang.harga_diskon > 0) {
    return { price: barang.harga_diskon, tier: 'kulak' };
  }
  return { price: barang.harga_jual, tier: 'ecer' };
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatTierLabel(tier: TierHarga): string {
  if (tier === 'karton') return 'Karton';
  if (tier === 'kulak') return 'Kulak';
  return 'Ecer';
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return '-';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    const d = (ts as { toDate: () => Date }).toDate();
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  }
  if (ts instanceof Date) {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(ts);
  }
  return '-';
}
