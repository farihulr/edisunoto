import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AppErrorBoundary, FirebaseProvider, useFirebase } from './contexts/FirebaseContext';
import { createOperatorAuthAccount, db, handleFirestoreError, OperationType } from './lib/firebase';
import { TopNavBar } from './components/TopNavBar';
import { KasirView } from './components/KasirView';
import { BarangView } from './components/BarangView';
import { HistoriView } from './components/HistoriView';
import { LaporanView } from './components/LaporanView';
import { PelangganView } from './components/PelangganView';
import { PegawaiView } from './components/PegawaiView';
import { ReceiptModal } from './components/ReceiptModal';
import { OperatorLoginScreen } from './components/OperatorLoginScreen';
import {
  buildOperatorInternalEmail,
  sanitizeStoreCode,
  sanitizeUsername,
} from './lib/validation';
import type {
  ActiveOperatorSession,
  ActiveTab,
  Barang,
  CartItem,
  Operator,
  OperatorRole,
  OperatorUidRecord,
  Pegawai,
  Pelanggan,
  StoreDirectoryEntry,
  StoreProfile,
  Transaksi,
  TransaksiItem,
} from './types/pos';

const SAMPLE_BARANG: Omit<Barang, 'ownerId' | 'createdAt' | 'updatedAt'>[] = [
  {
    id_barang: '899100210101',
    nama_barang: 'Kopi Kapal Api Special 165g',
    satuan: 'Pcs',
    id_kategori: 1,
    harga_beli: 12500,
    harga_jual: 15000,
    harga_diskon: 14000,
    mindiskon: 5,
    harga_lain: 13500,
    mindiskon2: 12,
    persediaan: 48,
    balance: 48,
    poin: 2,
  },
  {
    id_barang: '899886620032',
    nama_barang: 'Indomie Goreng Original 85g',
    satuan: 'Bks',
    id_kategori: 2,
    harga_beli: 2700,
    harga_jual: 3500,
    harga_diskon: 3200,
    mindiskon: 10,
    harga_lain: 3000,
    mindiskon2: 40,
    persediaan: 160,
    balance: 160,
    poin: 1,
  },
  {
    id_barang: '899276113901',
    nama_barang: 'Aqua Air Mineral 600ml',
    satuan: 'Btl',
    id_kategori: 1,
    harga_beli: 2500,
    harga_jual: 4000,
    harga_diskon: 3500,
    mindiskon: 6,
    harga_lain: 3000,
    mindiskon2: 24,
    persediaan: 96,
    balance: 96,
    poin: 1,
  },
  {
    id_barang: '899999905121',
    nama_barang: 'Minyak Goreng Bimoli 2L',
    satuan: 'Pouch',
    id_kategori: 3,
    harga_beli: 33000,
    harga_jual: 37500,
    harga_diskon: 36000,
    mindiskon: 3,
    harga_lain: 35000,
    mindiskon2: 6,
    persediaan: 30,
    balance: 30,
    poin: 5,
  },
  {
    id_barang: '899110202011',
    nama_barang: 'Gula Pasir Gulaku 1kg',
    satuan: 'Pack',
    id_kategori: 3,
    harga_beli: 15500,
    harga_jual: 18000,
    harga_diskon: 17200,
    mindiskon: 5,
    harga_lain: 16800,
    mindiskon2: 10,
    persediaan: 40,
    balance: 40,
    poin: 3,
  },
  {
    id_barang: '899238811201',
    nama_barang: 'Teh Pucuk Harum 350ml',
    satuan: 'Btl',
    id_kategori: 1,
    harga_beli: 2800,
    harga_jual: 4000,
    harga_diskon: 3600,
    mindiskon: 6,
    harga_lain: 3300,
    mindiskon2: 24,
    persediaan: 72,
    balance: 72,
    poin: 1,
  },
  {
    id_barang: '899886620049',
    nama_barang: 'Indomie Soto Mie 70g',
    satuan: 'Bks',
    id_kategori: 2,
    harga_beli: 2600,
    harga_jual: 3500,
    harga_diskon: 3200,
    mindiskon: 10,
    harga_lain: 2950,
    mindiskon2: 40,
    persediaan: 120,
    balance: 120,
    poin: 1,
  },
  {
    id_barang: '899886620056',
    nama_barang: 'Indomie Ayam Bawang 69g',
    satuan: 'Bks',
    id_kategori: 2,
    harga_beli: 2600,
    harga_jual: 3500,
    harga_diskon: 3200,
    mindiskon: 10,
    harga_lain: 2950,
    mindiskon2: 40,
    persediaan: 100,
    balance: 100,
    poin: 1,
  },
  {
    id_barang: '899276113918',
    nama_barang: 'Aqua Air Mineral 1500ml',
    satuan: 'Btl',
    id_kategori: 1,
    harga_beli: 4800,
    harga_jual: 6500,
    harga_diskon: 5800,
    mindiskon: 6,
    harga_lain: 5400,
    mindiskon2: 12,
    persediaan: 60,
    balance: 60,
    poin: 1,
  },
  {
    id_barang: '899100210118',
    nama_barang: 'Good Day Cappuccino 250ml',
    satuan: 'Btl',
    id_kategori: 1,
    harga_beli: 5200,
    harga_jual: 7000,
    harga_diskon: 6500,
    mindiskon: 6,
    harga_lain: 6000,
    mindiskon2: 24,
    persediaan: 48,
    balance: 48,
    poin: 2,
  },
  {
    id_barang: '899703556101',
    nama_barang: 'Teh Botol Sosro Kotak 250ml',
    satuan: 'Pcs',
    id_kategori: 1,
    harga_beli: 3200,
    harga_jual: 4500,
    harga_diskon: 4000,
    mindiskon: 6,
    harga_lain: 3700,
    mindiskon2: 24,
    persediaan: 72,
    balance: 72,
    poin: 1,
  },
  {
    id_barang: '899275310110',
    nama_barang: 'Susu Ultra Milk Full Cream 1L',
    satuan: 'Kotak',
    id_kategori: 1,
    harga_beli: 16500,
    harga_jual: 19500,
    harga_diskon: 18500,
    mindiskon: 4,
    harga_lain: 17800,
    mindiskon2: 12,
    persediaan: 36,
    balance: 36,
    poin: 3,
  },
  {
    id_barang: '899275310219',
    nama_barang: 'Susu Ultra Milk Cokelat 250ml',
    satuan: 'Kotak',
    id_kategori: 1,
    harga_beli: 5000,
    harga_jual: 6500,
    harga_diskon: 6000,
    mindiskon: 6,
    harga_lain: 5600,
    mindiskon2: 24,
    persediaan: 64,
    balance: 64,
    poin: 1,
  },
  {
    id_barang: '899317553101',
    nama_barang: 'Beras Pandan Wangi Cap Topi Koki 5kg',
    satuan: 'Sak',
    id_kategori: 3,
    harga_beli: 68000,
    harga_jual: 76000,
    harga_diskon: 73500,
    mindiskon: 3,
    harga_lain: 71500,
    mindiskon2: 5,
    persediaan: 20,
    balance: 20,
    poin: 10,
  },
  {
    id_barang: '899190610101',
    nama_barang: 'Tepung Terigu Segitiga Biru 1kg',
    satuan: 'Pack',
    id_kategori: 3,
    harga_beli: 11500,
    harga_jual: 14000,
    harga_diskon: 13200,
    mindiskon: 5,
    harga_lain: 12600,
    mindiskon2: 12,
    persediaan: 35,
    balance: 35,
    poin: 2,
  },
  {
    id_barang: '899999911022',
    nama_barang: 'Kecap Manis Bango 520ml',
    satuan: 'Pouch',
    id_kategori: 3,
    harga_beli: 20500,
    harga_jual: 24500,
    harga_diskon: 23000,
    mindiskon: 4,
    harga_lain: 22000,
    mindiskon2: 12,
    persediaan: 32,
    balance: 32,
    poin: 4,
  },
  {
    id_barang: '899886650101',
    nama_barang: 'Saus Sambal ABC Asli 335ml',
    satuan: 'Btl',
    id_kategori: 3,
    harga_beli: 13500,
    harga_jual: 16500,
    harga_diskon: 15500,
    mindiskon: 4,
    harga_lain: 14800,
    mindiskon2: 12,
    persediaan: 28,
    balance: 28,
    poin: 2,
  },
  {
    id_barang: '899277211101',
    nama_barang: 'Garam Dapur Refina 500g',
    satuan: 'Pack',
    id_kategori: 3,
    harga_beli: 3200,
    harga_jual: 4500,
    harga_diskon: 4000,
    mindiskon: 6,
    harga_lain: 3700,
    mindiskon2: 20,
    persediaan: 50,
    balance: 50,
    poin: 1,
  },
  {
    id_barang: '899600130101',
    nama_barang: 'Roma Kelapa Biskuit 300g',
    satuan: 'Pack',
    id_kategori: 2,
    harga_beli: 9500,
    harga_jual: 12000,
    harga_diskon: 11200,
    mindiskon: 5,
    harga_lain: 10500,
    mindiskon2: 12,
    persediaan: 42,
    balance: 42,
    poin: 2,
  },
  {
    id_barang: '899589911002',
    nama_barang: 'Chitato Rasa Sapi Panggang 68g',
    satuan: 'Pcs',
    id_kategori: 2,
    harga_beli: 8800,
    harga_jual: 11500,
    harga_diskon: 10500,
    mindiskon: 6,
    harga_lain: 9800,
    mindiskon2: 15,
    persediaan: 45,
    balance: 45,
    poin: 2,
  },
  {
    id_barang: '899274511001',
    nama_barang: 'SilverQueen Chunky Bar Cashew 95g',
    satuan: 'Pcs',
    id_kategori: 2,
    harga_beli: 19000,
    harga_jual: 23500,
    harga_diskon: 22000,
    mindiskon: 4,
    harga_lain: 21000,
    mindiskon2: 10,
    persediaan: 30,
    balance: 30,
    poin: 4,
  },
  {
    id_barang: '899889920101',
    nama_barang: 'Sari Roti Tawar Kupas 200g',
    satuan: 'Pack',
    id_kategori: 2,
    harga_beli: 11500,
    harga_jual: 14500,
    harga_diskon: 13500,
    mindiskon: 3,
    harga_lain: 12800,
    mindiskon2: 6,
    persediaan: 24,
    balance: 24,
    poin: 2,
  },
  {
    id_barang: '899999950201',
    nama_barang: 'Sabun Mandi Lifebuoy Total 10 110g',
    satuan: 'Pcs',
    id_kategori: 4,
    harga_beli: 3800,
    harga_jual: 5000,
    harga_diskon: 4600,
    mindiskon: 6,
    harga_lain: 4300,
    mindiskon2: 24,
    persediaan: 60,
    balance: 60,
    poin: 1,
  },
  {
    id_barang: '899999950311',
    nama_barang: 'Shampo Sunsilk Black Shine 160ml',
    satuan: 'Btl',
    id_kategori: 4,
    harga_beli: 18500,
    harga_jual: 23000,
    harga_diskon: 21500,
    mindiskon: 3,
    harga_lain: 20500,
    mindiskon2: 12,
    persediaan: 28,
    balance: 28,
    poin: 3,
  },
  {
    id_barang: '899999950421',
    nama_barang: 'Pasta Gigi Pepsodent Herbal 190g',
    satuan: 'Pcs',
    id_kategori: 4,
    harga_beli: 12000,
    harga_jual: 15500,
    harga_diskon: 14500,
    mindiskon: 4,
    harga_lain: 13800,
    mindiskon2: 12,
    persediaan: 40,
    balance: 40,
    poin: 2,
  },
  {
    id_barang: '899886610511',
    nama_barang: 'Deterjen Rinso Anti Noda 770g',
    satuan: 'Pack',
    id_kategori: 4,
    harga_beli: 19500,
    harga_jual: 24000,
    harga_diskon: 22500,
    mindiskon: 3,
    harga_lain: 21500,
    mindiskon2: 12,
    persediaan: 34,
    balance: 34,
    poin: 3,
  },
  {
    id_barang: '899999950601',
    nama_barang: 'Sabun Cuci Piring Sunlight 650ml',
    satuan: 'Pouch',
    id_kategori: 4,
    harga_beli: 13000,
    harga_jual: 16500,
    harga_diskon: 15500,
    mindiskon: 4,
    harga_lain: 14500,
    mindiskon2: 12,
    persediaan: 42,
    balance: 42,
    poin: 2,
  },
  {
    id_barang: '899305311001',
    nama_barang: 'Tisu Wajah Paseo Soft Pack 250s',
    satuan: 'Pack',
    id_kategori: 4,
    harga_beli: 10500,
    harga_jual: 13500,
    harga_diskon: 12500,
    mindiskon: 4,
    harga_lain: 11800,
    mindiskon2: 12,
    persediaan: 50,
    balance: 50,
    poin: 2,
  },
  {
    id_barang: '899269640101',
    nama_barang: 'Susu Kental Manis Frisian Flag 545g',
    satuan: 'Pouch',
    id_kategori: 3,
    harga_beli: 15000,
    harga_jual: 18500,
    harga_diskon: 17500,
    mindiskon: 4,
    harga_lain: 16800,
    mindiskon2: 12,
    persediaan: 38,
    balance: 38,
    poin: 3,
  },
  {
    id_barang: '899800901001',
    nama_barang: 'Baterai ABC Alkaline AA Isi 2',
    satuan: 'Pack',
    id_kategori: 5,
    harga_beli: 11000,
    harga_jual: 14500,
    harga_diskon: 13500,
    mindiskon: 4,
    harga_lain: 12800,
    mindiskon2: 12,
    persediaan: 44,
    balance: 44,
    poin: 2,
  },
];

function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (ts instanceof Date) return ts.getTime();
  return 0;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function hashPasswordClientPbkdf2(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(derived))}`;
}

async function verifyPasswordClientPbkdf2(password: string, storedHash: string): Promise<boolean> {
  const match = /^pbkdf2\$([a-f0-9]{32})\$([a-f0-9]{64})$/.exec(storedHash);
  if (!match) return false;
  const [, saltHex, expectedHex] = match;
  const saltBytes = hexToBytes(saltHex);
  const salt = new Uint8Array(saltBytes.length);
  salt.set(saltBytes);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  const actualHex = bytesToHex(new Uint8Array(derived));
  if (actualHex.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHex.length; i += 1) {
    diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  }
  return diff === 0;
}

async function hashPasswordOnServer(password: string): Promise<string> {
  try {
    const res = await fetch('/api/operators/hash-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const json = (await res.json()) as { passwordHash?: string; error?: string };
      if (res.ok && json.passwordHash) {
        return json.passwordHash;
      }
      if (!res.ok && res.status !== 404 && res.status !== 405) {
        throw new Error(json.error || 'Gagal memproses password di server.');
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Password harus')) {
      throw err;
    }
  }
  return hashPasswordClientPbkdf2(password);
}

async function verifyPasswordOnServer(payload: {
  username: string;
  password: string;
  passwordHash: string;
  role: OperatorRole;
  nama: string;
}): Promise<{ token: string; operator: { username: string; nama: string; role: OperatorRole } }> {
  if (payload.passwordHash.startsWith('pbkdf2$')) {
    const valid = await verifyPasswordClientPbkdf2(payload.password, payload.passwordHash);
    if (!valid) {
      throw new Error('Username atau password salah.');
    }
    return {
      token: `local_${Date.now()}`,
      operator: { username: payload.username, nama: payload.nama, role: payload.role },
    };
  }
  const res = await fetch('/api/operators/verify-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = (await res.json()) as {
    ok?: boolean;
    token?: string;
    operator?: { username: string; nama: string; role: OperatorRole };
    error?: string;
  };
  if (!res.ok || !json.ok || !json.token || !json.operator) {
    throw new Error(json.error || 'Username atau password salah.');
  }
  return { token: json.token, operator: json.operator };
}

const STORAGE_STORE_CODE_KEY = 'kasirku_store_code';
const STORAGE_STORE_OWNER_KEY = 'kasirku_store_owner_id';

function getInitialStoreCode(): string {
  if (typeof window === 'undefined') return '';
  const fromQuery = new URLSearchParams(window.location.search).get('toko');
  if (fromQuery) {
    const clean = sanitizeStoreCode(fromQuery);
    if (clean) {
      window.localStorage.setItem(STORAGE_STORE_CODE_KEY, clean);
      return clean;
    }
  }
  return sanitizeStoreCode(window.localStorage.getItem(STORAGE_STORE_CODE_KEY) || '');
}

function parseStoreCodeFromInternalEmail(email: string | null | undefined): string {
  if (!email || !email.endsWith('@operator.kasirku.local')) return '';
  const atIdx = email.indexOf('@');
  if (atIdx <= 0) return '';
  const localPart = email.slice(0, atIdx);
  const lastDot = localPart.lastIndexOf('.');
  if (lastDot < 0) return '';
  return sanitizeStoreCode(localPart.slice(lastDot + 1));
}

function PosWorkspace() {
  const { user, authReady, authError, signInWithGoogle, signInWithEmailPassword, logout } =
    useFirebase();
  const [activeTab, setActiveTab] = useState<ActiveTab>('kasir');
  const [activeCashier, setActiveCashier] = useState<string>('Yuli');
  const [activeSession, setActiveSession] = useState<ActiveOperatorSession | null>(null);
  const [sessionInitializedForUid, setSessionInitializedForUid] = useState<string | null>(null);
  const [storeOwnerId, setStoreOwnerId] = useState<string | null>(null);
  const [storeCode, setStoreCode] = useState<string>(() => getInitialStoreCode());
  const [resolvingSession, setResolvingSession] = useState<boolean>(false);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const [storeProfile, setStoreProfile] = useState<StoreProfile | null>(null);
  const [barangList, setBarangList] = useState<Barang[]>([]);
  const [transaksiList, setTransaksiList] = useState<Transaksi[]>([]);
  const [pelangganList, setPelangganList] = useState<Pelanggan[]>([]);
  const [pegawaiList, setPegawaiList] = useState<Pegawai[]>([]);
  const [operatorsList, setOperatorsList] = useState<Operator[]>([]);

  const [loadingBarang, setLoadingBarang] = useState(true);
  const [loadingTransaksi, setLoadingTransaksi] = useState(true);
  const [loadingPelanggan, setLoadingPelanggan] = useState(true);

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptTx, setReceiptTx] = useState<Transaksi | null>(null);
  const [receiptItems, setReceiptItems] = useState<TransaksiItem[]>([]);

  const isOperatorAuthUser = Boolean(
    user &&
      (user.email?.endsWith('@operator.kasirku.local') ||
        user.providerData.some((p) => p.providerId === 'password'))
  );

  const ensureStoreCodeForOwner = useCallback(
    async (ownerUid: string, ownerEmail: string | null, profile: StoreProfile | null): Promise<string> => {
      if (profile?.store_code) {
        const cleanExisting = sanitizeStoreCode(profile.store_code);
        if (cleanExisting) {
          setStoreCode(cleanExisting);
          window.localStorage.setItem(STORAGE_STORE_CODE_KEY, cleanExisting);
          window.localStorage.setItem(STORAGE_STORE_OWNER_KEY, ownerUid);
          try {
            const dirSnap = await getDoc(doc(db, 'storeDirectory', cleanExisting));
            if (!dirSnap.exists()) {
              await setDoc(doc(db, 'storeDirectory', cleanExisting), {
                store_code: cleanExisting,
                store_name: profile.store_name || 'KasirKu Mart',
                ownerId: ownerUid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          } catch {
            // Ignore directory sync error if already claimed
          }
          return cleanExisting;
        }
      }

      const rawBase = sanitizeStoreCode((ownerEmail?.split('@')[0] || 'toko').replace(/[^a-z0-9_-]/gi, ''));
      const base = rawBase.length >= 3 ? rawBase.slice(0, 30) : `toko-${ownerUid.slice(0, 4).toLowerCase()}`;
      let chosen = base;
      try {
        const existingDir = await getDoc(doc(db, 'storeDirectory', base));
        if (existingDir.exists() && (existingDir.data() as StoreDirectoryEntry).ownerId !== ownerUid) {
          chosen = `${base.slice(0, 30)}-${ownerUid.slice(0, 4).toLowerCase()}`;
        }
        await setDoc(doc(db, 'storeDirectory', chosen), {
          store_code: chosen,
          store_name: profile?.store_name || 'KasirKu Mart',
          ownerId: ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        chosen = `${base.slice(0, 28)}-${ownerUid.slice(0, 6).toLowerCase()}`;
        await setDoc(doc(db, 'storeDirectory', chosen), {
          store_code: chosen,
          store_name: profile?.store_name || 'KasirKu Mart',
          ownerId: ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (profile) {
        await updateDoc(doc(db, 'stores', ownerUid), {
          store_code: chosen,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'stores', ownerUid), {
          store_name: 'KasirKu Mart',
          store_address: '',
          store_code: chosen,
          ownerId: ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setStoreCode(chosen);
      window.localStorage.setItem(STORAGE_STORE_CODE_KEY, chosen);
      window.localStorage.setItem(STORAGE_STORE_OWNER_KEY, ownerUid);
      return chosen;
    },
    []
  );

  // Restore session on auth state change (supports both Google Owner and direct Password Operator)
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setActiveSession(null);
      setStoreOwnerId(null);
      setSessionInitializedForUid(null);
      setResolvingSession(false);
      return;
    }

    if (sessionInitializedForUid === user.uid) {
      return;
    }

    if (!isOperatorAuthUser) {
      setStoreOwnerId(user.uid);
      window.localStorage.setItem(STORAGE_STORE_OWNER_KEY, user.uid);
      setActiveSession({
        username: user.email || 'pemilik',
        nama: user.displayName || 'Pemilik',
        role: 'admin',
        source: 'google',
      });
      setSessionInitializedForUid(user.uid);
      setSessionError(null);
      return;
    }

    let cancelled = false;
    setResolvingSession(true);
    setSessionError(null);

    void (async () => {
      try {
        const parsedCode = parseStoreCodeFromInternalEmail(user.email);
        const savedCode = sanitizeStoreCode(
          parsedCode || window.localStorage.getItem(STORAGE_STORE_CODE_KEY) || ''
        );
        let resolvedOwnerId = window.localStorage.getItem(STORAGE_STORE_OWNER_KEY) || '';

        if (savedCode) {
          const dirSnap = await getDoc(doc(db, 'storeDirectory', savedCode));
          if (dirSnap.exists()) {
            resolvedOwnerId = (dirSnap.data() as StoreDirectoryEntry).ownerId;
          }
        }

        if (!resolvedOwnerId) {
          throw new Error('Kode Toko tidak ditemukan. Silakan masuk kembali.');
        }

        const opUidSnap = await getDoc(doc(db, 'stores', resolvedOwnerId, 'operatorUids', user.uid));
        if (!opUidSnap.exists()) {
          throw new Error('Akun operator tidak ditemukan di toko ini.');
        }

        const opRec = opUidSnap.data() as OperatorUidRecord;
        if (!opRec.aktif) {
          throw new Error('Akun ini sedang dinonaktifkan oleh Admin.');
        }

        if (cancelled) return;
        if (savedCode) {
          setStoreCode(savedCode);
          window.localStorage.setItem(STORAGE_STORE_CODE_KEY, savedCode);
        }
        window.localStorage.setItem(STORAGE_STORE_OWNER_KEY, resolvedOwnerId);
        setStoreOwnerId(resolvedOwnerId);
        setActiveSession({
          username: opRec.username,
          nama: opRec.nama,
          role: opRec.role,
          source: 'password',
        });
        setActiveCashier(opRec.nama);
        setSessionInitializedForUid(user.uid);
      } catch (err) {
        if (cancelled) return;
        setSessionError(err instanceof Error ? err.message : 'Sesi operator tidak valid.');
        await logout();
      } finally {
        if (!cancelled) setResolvingSession(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user, isOperatorAuthUser, sessionInitializedForUid, logout]);

  // Auto-ensure store_code once Google Owner is connected
  useEffect(() => {
    if (!authReady || !user || isOperatorAuthUser || !storeOwnerId) return;
    if (storeProfile && storeProfile.store_code) {
      const clean = sanitizeStoreCode(storeProfile.store_code);
      if (clean) {
        setStoreCode(clean);
        window.localStorage.setItem(STORAGE_STORE_CODE_KEY, clean);
      }
      return;
    }
    void ensureStoreCodeForOwner(user.uid, user.email, storeProfile);
  }, [authReady, user, isOperatorAuthUser, storeOwnerId, storeProfile, ensureStoreCodeForOwner]);

  useEffect(() => {
    if (!authReady || !user || !storeOwnerId || !activeSession) return;

    const storeRef = doc(db, 'stores', storeOwnerId);
    const unsubStore = onSnapshot(
      storeRef,
      (snap) => {
        if (snap.exists()) {
          setStoreProfile(snap.data() as StoreProfile);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `stores/${storeOwnerId}`)
    );

    const barangPath = `stores/${storeOwnerId}/barang`;
    const barangQuery = query(
      collection(db, barangPath),
      where('ownerId', '==', storeOwnerId),
      limit(500)
    );
    const unsubBarang = onSnapshot(
      barangQuery,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as Barang);
        items.sort((a, b) => a.nama_barang.localeCompare(b.nama_barang));
        setBarangList(items);
        setLoadingBarang(false);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, barangPath)
    );

    const txPath = `stores/${storeOwnerId}/transaksi`;
    const txQuery = query(
      collection(db, txPath),
      where('ownerId', '==', storeOwnerId),
      limit(2000)
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Transaksi);
        list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setTransaksiList(list);
        setLoadingTransaksi(false);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, txPath)
    );

    const plgPath = `stores/${storeOwnerId}/pelanggan`;
    const plgQuery = query(
      collection(db, plgPath),
      where('ownerId', '==', storeOwnerId),
      limit(200)
    );
    const unsubPlg = onSnapshot(
      plgQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Pelanggan);
        list.sort((a, b) => a.nama.localeCompare(b.nama));
        setPelangganList(list);
        setLoadingPelanggan(false);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, plgPath)
    );

    const isAdminSession = activeSession.role === 'admin' || !isOperatorAuthUser;
    let unsubPgw: () => void = () => {};
    let unsubOp: () => void = () => {};

    if (isAdminSession) {
      const pgwPath = `stores/${storeOwnerId}/pegawai`;
      const pgwQuery = query(
        collection(db, pgwPath),
        where('ownerId', '==', storeOwnerId),
        limit(50)
      );
      unsubPgw = onSnapshot(
        pgwQuery,
        (snap) => {
          const list = snap.docs.map((d) => d.data() as Pegawai);
          list.sort((a, b) => a.nama.localeCompare(b.nama));
          setPegawaiList(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, pgwPath)
      );

      const opPath = `stores/${storeOwnerId}/operators`;
      const opQuery = query(
        collection(db, opPath),
        where('ownerId', '==', storeOwnerId),
        limit(100)
      );
      unsubOp = onSnapshot(
        opQuery,
        (snap) => {
          const list = snap.docs.map((d) => d.data() as Operator);
          list.sort((a, b) => a.username.localeCompare(b.username));
          setOperatorsList(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, opPath)
      );
    }

    return () => {
      unsubStore();
      unsubBarang();
      unsubTx();
      unsubPlg();
      unsubPgw();
      unsubOp();
    };
  }, [authReady, user, storeOwnerId, activeSession, isOperatorAuthUser]);

  if (!authReady || resolvingSession) {
    return (
      <div className="h-screen w-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-600">Menyiapkan aplikasi kasir...</div>
      </div>
    );
  }

  const handleOperatorLogin = async (
    storeCodeInput: string,
    usernameRaw: string,
    password: string
  ) => {
    setSessionError(null);
    const cleanCode = sanitizeStoreCode(storeCodeInput);
    const cleanUser = sanitizeUsername(usernameRaw);

    // If Google Owner is currently connected on this device and the operator is a legacy account without authUid
    if (user && !isOperatorAuthUser && cleanCode === storeCode) {
      const legacyOp = operatorsList.find((o) => o.username === cleanUser);
      if (legacyOp && !legacyOp.authUid) {
        if (!legacyOp.aktif) {
          throw new Error('Akun ini sedang dinonaktifkan oleh Admin.');
        }
        const verified = await verifyPasswordOnServer({
          username: legacyOp.username,
          password,
          passwordHash: legacyOp.passwordHash,
          role: legacyOp.role,
          nama: legacyOp.nama,
        });
        setActiveSession({
          username: verified.operator.username,
          nama: verified.operator.nama,
          role: verified.operator.role,
          source: 'password',
          token: verified.token,
        });
        setActiveCashier(verified.operator.nama);
        setActiveTab('kasir');
        return;
      }
    }

    const internalEmail = buildOperatorInternalEmail(cleanUser, cleanCode);
    const authedOp = await signInWithEmailPassword(internalEmail, password);

    const dirSnap = await getDoc(doc(db, 'storeDirectory', cleanCode));
    if (!dirSnap.exists()) {
      await logout();
      throw new Error('Kode Toko tidak ditemukan.');
    }
    const resolvedOwnerId = (dirSnap.data() as StoreDirectoryEntry).ownerId;

    const opUidSnap = await getDoc(doc(db, 'stores', resolvedOwnerId, 'operatorUids', authedOp.uid));
    if (!opUidSnap.exists()) {
      await logout();
      throw new Error('Akun operator tidak terdaftar di toko ini.');
    }

    const opRec = opUidSnap.data() as OperatorUidRecord;
    if (!opRec.aktif) {
      await logout();
      throw new Error('Akun ini sedang dinonaktifkan oleh Admin.');
    }

    window.localStorage.setItem(STORAGE_STORE_CODE_KEY, cleanCode);
    window.localStorage.setItem(STORAGE_STORE_OWNER_KEY, resolvedOwnerId);
    setStoreCode(cleanCode);
    setStoreOwnerId(resolvedOwnerId);
    setActiveSession({
      username: opRec.username,
      nama: opRec.nama,
      role: opRec.role,
      source: 'password',
    });
    setSessionInitializedForUid(authedOp.uid);
    setActiveCashier(opRec.nama);
    setActiveTab('kasir');
  };

  const handleGoogleReauth = async () => {
    setSessionError(null);
    const authedUser = await signInWithGoogle();
    if (authedUser) {
      window.localStorage.setItem(STORAGE_STORE_OWNER_KEY, authedUser.uid);
      setStoreOwnerId(authedUser.uid);
      setActiveSession({
        username: authedUser.email || 'pemilik',
        nama: authedUser.displayName || 'Pemilik',
        role: 'admin',
        source: 'google',
      });
      setSessionInitializedForUid(authedUser.uid);
      setActiveTab('kasir');
    }
  };

  if (!user || !activeSession || !storeOwnerId) {
    return (
      <OperatorLoginScreen
        googleUser={user && !isOperatorAuthUser ? user : null}
        initialStoreCode={storeCode}
        authError={sessionError || authError}
        onLoginOperator={handleOperatorLogin}
        onSignInGoogle={handleGoogleReauth}
        onDisconnectGoogle={logout}
      />
    );
  }

  const currentRole = activeSession.role;
  const effectiveTab: ActiveTab =
    currentRole === 'kasir' && (activeTab === 'barang' || activeTab === 'pegawai')
      ? 'kasir'
      : activeTab;
  const displayCashierName =
    activeSession.source === 'password'
      ? `${activeSession.nama} (${activeSession.role === 'admin' ? 'Admin' : 'Kasir'})`
      : `${activeCashier} (Admin)`;

  // Barang Handlers
  const handleAddBarang = async (data: Omit<Barang, 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    const path = `stores/${storeOwnerId}/barang/${data.id_barang}`;
    try {
      await setDoc(doc(db, path), {
        ...data,
        ownerId: storeOwnerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleUpdateBarang = async (data: Omit<Barang, 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    const path = `stores/${storeOwnerId}/barang/${data.id_barang}`;
    try {
      await updateDoc(doc(db, path), {
        nama_barang: data.nama_barang,
        harga_beli: data.harga_beli,
        satuan: data.satuan,
        harga_diskon: data.harga_diskon,
        harga_jual: data.harga_jual,
        harga_lain: data.harga_lain,
        id_kategori: data.id_kategori,
        persediaan: data.persediaan,
        balance: data.balance,
        mindiskon: data.mindiskon,
        mindiskon2: data.mindiskon2,
        poin: data.poin,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleUpdatePoin = async (idBarang: string, poin: number) => {
    const path = `stores/${storeOwnerId}/barang/${idBarang}`;
    try {
      await updateDoc(doc(db, path), {
        poin,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteBarang = async (idBarang: string) => {
    const path = `stores/${storeOwnerId}/barang/${idBarang}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSeedSampleBarang = async () => {
    const path = `stores/${storeOwnerId}/barang`;
    const existingIds = new Set(barangList.map((b) => b.id_barang));
    const missingItems = SAMPLE_BARANG.filter((item) => !existingIds.has(item.id_barang));
    if (missingItems.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const item of missingItems) {
        batch.set(doc(db, path, item.id_barang), {
          ...item,
          ownerId: storeOwnerId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  // Checkout Handler
  const handleCheckout = async ({
    cart,
    total,
    bayar,
    kembali,
    totalPoin,
    pelanggan,
  }: {
    cart: CartItem[];
    total: number;
    bayar: number;
    kembali: number;
    totalPoin: number;
    pelanggan: Pelanggan | null;
  }) => {
    const txId = `TRX-${Date.now()}`;
    const txPath = `stores/${storeOwnerId}/transaksi/${txId}`;
    const totalItemQty = cart.reduce((sum, c) => sum + c.qty, 0);
    const cashierForReceipt = activeSession.source === 'password' ? activeSession.nama : activeCashier;

    try {
      const batch = writeBatch(db);
      const txPayload: Record<string, unknown> = {
        id_transaksi: txId,
        total,
        bayar,
        kembali,
        total_poin: totalPoin,
        jumlah_item: totalItemQty,
        kasir_nama: cashierForReceipt,
        status: 'completed',
        ownerId: storeOwnerId,
        createdAt: serverTimestamp(),
      };
      if (pelanggan) {
        txPayload.pelanggan_id = pelanggan.id_pelanggan;
        txPayload.pelanggan_nama = pelanggan.nama;
      }

      batch.set(doc(db, txPath), txPayload);

      const lineItemsForReceipt: TransaksiItem[] = [];

      cart.forEach((c, idx) => {
        const itemId = `item_${idx + 1}`;
        const itemDocRef = doc(db, `${txPath}/items`, itemId);
        const itemData: TransaksiItem = {
          id_barang: c.barang.id_barang,
          nama_barang: c.barang.nama_barang,
          qty: c.qty,
          harga_satuan: c.harga_satuan,
          tier_harga: c.tier_harga,
          subtotal: c.subtotal,
          poin: c.barang.poin || 0,
          ownerId: storeOwnerId,
        };
        lineItemsForReceipt.push(itemData);
        batch.set(itemDocRef, {
          ...itemData,
          createdAt: serverTimestamp(),
        });

        const nextPersediaan = Math.max(0, c.barang.persediaan - c.qty);
        const nextBalance = c.barang.balance - c.qty;
        batch.update(doc(db, `stores/${storeOwnerId}/barang`, c.barang.id_barang), {
          persediaan: nextPersediaan,
          balance: nextBalance,
          updatedAt: serverTimestamp(),
        });
      });

      if (pelanggan && totalPoin > 0) {
        batch.update(doc(db, `stores/${storeOwnerId}/pelanggan`, pelanggan.id_pelanggan), {
          poin: pelanggan.poin + totalPoin,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      setReceiptTx({
        id_transaksi: txId,
        total,
        bayar,
        kembali,
        total_poin: totalPoin,
        jumlah_item: totalItemQty,
        kasir_nama: cashierForReceipt,
        pelanggan_id: pelanggan?.id_pelanggan,
        pelanggan_nama: pelanggan?.nama,
        status: 'completed',
        ownerId: storeOwnerId,
        createdAt: new Date(),
      });
      setReceiptItems(lineItemsForReceipt);
      setReceiptOpen(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, txPath);
    }
  };

  const handlePrintSavedReceipt = async (tx: Transaksi) => {
    const itemsPath = `stores/${storeOwnerId}/transaksi/${tx.id_transaksi}/items`;
    try {
      const snap = await getDocs(
        query(collection(db, itemsPath), where('ownerId', '==', storeOwnerId), limit(100))
      );
      const items = snap.docs.map((d) => d.data() as TransaksiItem);
      setReceiptTx(tx);
      setReceiptItems(items);
      setReceiptOpen(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, itemsPath);
    }
  };

  const handleVoidTransaksi = async (txId: string) => {
    const txPath = `stores/${storeOwnerId}/transaksi/${txId}`;
    try {
      await updateDoc(doc(db, txPath), { status: 'voided' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, txPath);
    }
  };

  // Pelanggan Handlers
  const handleAddPelanggan = async (data: Omit<Pelanggan, 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    const path = `stores/${storeOwnerId}/pelanggan/${data.id_pelanggan}`;
    try {
      await setDoc(doc(db, path), {
        ...data,
        ownerId: storeOwnerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleUpdatePelanggan = async (data: Omit<Pelanggan, 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    const path = `stores/${storeOwnerId}/pelanggan/${data.id_pelanggan}`;
    try {
      await updateDoc(doc(db, path), {
        nama: data.nama,
        no_hp: data.no_hp,
        poin: data.poin,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeletePelanggan = async (id: string) => {
    const path = `stores/${storeOwnerId}/pelanggan/${id}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Pegawai, Operators & Store Profile Handlers
  const handleAddPegawai = async (data: Omit<Pegawai, 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    const path = `stores/${storeOwnerId}/pegawai/${data.id_pegawai}`;
    try {
      await setDoc(doc(db, path), {
        ...data,
        ownerId: storeOwnerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleDeletePegawai = async (id: string) => {
    const path = `stores/${storeOwnerId}/pegawai/${id}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleCreateOperator = async (data: {
    username: string;
    nama: string;
    password: string;
    role: OperatorRole;
    aktif: boolean;
  }) => {
    const activeCode =
      storeCode ||
      (await ensureStoreCodeForOwner(storeOwnerId, user.email, storeProfile));
    const internalEmail = buildOperatorInternalEmail(data.username, activeCode);
    const authUid = await createOperatorAuthAccount(internalEmail, data.password);
    const passwordHash = await hashPasswordOnServer(data.password);
    const opPath = `stores/${storeOwnerId}/operators/${data.username}`;
    const uidPath = `stores/${storeOwnerId}/operatorUids/${authUid}`;

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, opPath), {
        username: data.username,
        nama: data.nama,
        role: data.role,
        passwordHash,
        authUid,
        internalEmail,
        aktif: data.aktif,
        ownerId: storeOwnerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, uidPath), {
        opUid: authUid,
        username: data.username,
        nama: data.nama,
        role: data.role,
        aktif: data.aktif,
        ownerId: storeOwnerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, opPath);
    }
  };

  const handleUpdateOperator = async (data: {
    username: string;
    nama: string;
    password?: string;
    role: OperatorRole;
    aktif: boolean;
    existingPasswordHash: string;
    existingAuthUid?: string;
    existingInternalEmail?: string;
  }) => {
    const activeCode =
      storeCode ||
      (!isOperatorAuthUser
        ? await ensureStoreCodeForOwner(storeOwnerId, user.email, storeProfile)
        : '');
    let nextAuthUid = data.existingAuthUid;
    let nextInternalEmail = data.existingInternalEmail;

    // Activate direct login for legacy operators when password is provided
    if (!nextAuthUid && data.password && activeCode) {
      nextInternalEmail = buildOperatorInternalEmail(data.username, activeCode);
      nextAuthUid = await createOperatorAuthAccount(nextInternalEmail, data.password);
    }

    const passwordHash = data.password
      ? await hashPasswordOnServer(data.password)
      : data.existingPasswordHash;
    const opPath = `stores/${storeOwnerId}/operators/${data.username}`;

    try {
      const batch = writeBatch(db);
      const opUpdates: Record<string, unknown> = {
        nama: data.nama,
        role: data.role,
        passwordHash,
        aktif: data.aktif,
        updatedAt: serverTimestamp(),
      };
      if (nextAuthUid && !data.existingAuthUid) {
        opUpdates.authUid = nextAuthUid;
        opUpdates.internalEmail = nextInternalEmail;
      }
      batch.update(doc(db, opPath), opUpdates);

      if (nextAuthUid) {
        const uidPath = `stores/${storeOwnerId}/operatorUids/${nextAuthUid}`;
        if (data.existingAuthUid) {
          batch.update(doc(db, uidPath), {
            username: data.username,
            nama: data.nama,
            role: data.role,
            aktif: data.aktif,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(doc(db, uidPath), {
            opUid: nextAuthUid,
            username: data.username,
            nama: data.nama,
            role: data.role,
            aktif: data.aktif,
            ownerId: storeOwnerId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, opPath);
    }
  };

  const handleDeleteOperator = async (username: string, authUid?: string) => {
    const path = `stores/${storeOwnerId}/operators/${username}`;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, path));
      if (authUid) {
        batch.delete(doc(db, `stores/${storeOwnerId}/operatorUids/${authUid}`));
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSaveStoreProfile = async (data: { store_name: string; store_address: string }) => {
    const path = `stores/${storeOwnerId}`;
    try {
      if (storeProfile) {
        await updateDoc(doc(db, path), {
          store_name: data.store_name,
          store_address: data.store_address,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, path), {
          store_name: data.store_name,
          store_address: data.store_address,
          ownerId: storeOwnerId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      if (storeCode && !isOperatorAuthUser) {
        await updateDoc(doc(db, 'storeDirectory', storeCode), {
          store_name: data.store_name,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-slate-50">
      <TopNavBar
        activeTab={effectiveTab}
        role={currentRole}
        onTabChange={setActiveTab}
        onSwitchAccount={() => {
          if (isOperatorAuthUser) {
            void logout();
          } else {
            setActiveSession(null);
          }
        }}
      />

      <main className="flex-1 flex flex-col min-h-0">
        {effectiveTab === 'kasir' && (
          <KasirView
            barangList={barangList}
            pelangganList={pelangganList}
            activeCashier={displayCashierName}
            loadingBarang={loadingBarang}
            receiptOpen={receiptOpen}
            onOpenBarangTab={() => {
              if (currentRole === 'admin') setActiveTab('barang');
            }}
            onCheckout={handleCheckout}
          />
        )}

        {effectiveTab === 'barang' && currentRole === 'admin' && (
          <BarangView
            barangList={barangList}
            loading={loadingBarang}
            onAddBarang={handleAddBarang}
            onUpdateBarang={handleUpdateBarang}
            onUpdatePoin={handleUpdatePoin}
            onDeleteBarang={handleDeleteBarang}
            onSeedSampleBarang={handleSeedSampleBarang}
          />
        )}

        {effectiveTab === 'histori' && (
          <HistoriView
            transaksiList={transaksiList}
            loading={loadingTransaksi}
            canVoid={currentRole === 'admin'}
            onPrintReceipt={handlePrintSavedReceipt}
            onVoidTransaksi={handleVoidTransaksi}
          />
        )}

        {effectiveTab === 'laporan' && (
          <LaporanView
            transaksiList={transaksiList}
            operatorsList={operatorsList}
            pegawaiList={pegawaiList}
            storeName={storeProfile?.store_name || 'KasirKu Mart'}
            loading={loadingTransaksi}
            receiptOpen={receiptOpen}
            onPrintReceipt={handlePrintSavedReceipt}
            onOpenKasirTab={() => setActiveTab('kasir')}
          />
        )}

        {effectiveTab === 'pelanggan' && (
          <PelangganView
            pelangganList={pelangganList}
            loading={loadingPelanggan}
            onAdd={handleAddPelanggan}
            onUpdate={handleUpdatePelanggan}
            onDelete={handleDeletePelanggan}
          />
        )}

        {effectiveTab === 'pegawai' && currentRole === 'admin' && (
          <PegawaiView
            pegawaiList={pegawaiList}
            operatorsList={operatorsList}
            activeCashier={activeCashier}
            storeProfile={storeProfile}
            storeCode={storeCode}
            isGoogleOwner={activeSession.source === 'google'}
            onSelectActiveCashier={setActiveCashier}
            onAddPegawai={handleAddPegawai}
            onDeletePegawai={handleDeletePegawai}
            onSaveStoreProfile={handleSaveStoreProfile}
            onCreateOperator={handleCreateOperator}
            onUpdateOperator={handleUpdateOperator}
            onDeleteOperator={handleDeleteOperator}
          />
        )}
      </main>

      <ReceiptModal
        open={receiptOpen}
        storeName={storeProfile?.store_name || 'KasirKu Mart'}
        storeAddress={storeProfile?.store_address || ''}
        transaksi={receiptTx}
        items={receiptItems}
        onClose={() => setReceiptOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <FirebaseProvider>
        <PosWorkspace />
      </FirebaseProvider>
    </AppErrorBoundary>
  );
}
