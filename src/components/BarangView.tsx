import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  PackagePlus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Barang } from '../types/pos';
import {
  formatRupiah,
  MAX_BARANG_ID_LEN,
  MAX_NAMA_BARANG_LEN,
  MAX_SATUAN_LEN,
  sanitizeId,
  validateBarangInput,
} from '../lib/validation';

interface BarangViewProps {
  barangList: Barang[];
  loading: boolean;
  onAddBarang: (data: Omit<Barang, 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateBarang: (data: Omit<Barang, 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdatePoin: (idBarang: string, poin: number) => Promise<void>;
  onDeleteBarang: (idBarang: string) => Promise<void>;
  onSeedSampleBarang: () => Promise<void>;
}

interface BarangFormState {
  id_barang: string;
  poin: string;
  nama_barang: string;
  id_kategori: string;
  satuan: string;
  harga_beli: string;
  harga_jual: string;    // Harga Ecer
  harga_diskon: string;  // Harga Kulak
  mindiskon: string;     // Min qty Kulak
  harga_lain: string;    // Harga Karton
  mindiskon2: string;    // Min qty Karton
  persediaan: string;
  balance: string;
}

const EMPTY_FORM: BarangFormState = {
  id_barang: '',
  poin: '0',
  nama_barang: '',
  id_kategori: '0',
  satuan: 'Pcs',
  harga_beli: '0',
  harga_jual: '0',
  harga_diskon: '0',
  mindiskon: '0',
  harga_lain: '0',
  mindiskon2: '0',
  persediaan: '0',
  balance: '0',
};

const ITEMS_PER_PAGE = 10;

type BarangFieldId =
  | 'brg-barcode'
  | 'brg-poin'
  | 'brg-nama'
  | 'brg-kategori'
  | 'brg-satuan'
  | 'brg-beli'
  | 'brg-ecer'
  | 'brg-kulak'
  | 'brg-min-kulak'
  | 'brg-karton'
  | 'brg-min-karton'
  | 'brg-stok'
  | 'brg-balance';

const FIELD_NAV_MAP: Record<
  BarangFieldId,
  {
    up?: BarangFieldId;
    down?: BarangFieldId;
    left?: BarangFieldId;
    right?: BarangFieldId;
  }
> = {
  'brg-barcode': { right: 'brg-poin', down: 'brg-beli' },
  'brg-poin': { left: 'brg-barcode', right: 'brg-nama', down: 'brg-ecer' },
  'brg-nama': { left: 'brg-poin', right: 'brg-kategori', down: 'brg-karton' },
  'brg-kategori': { left: 'brg-nama', right: 'brg-satuan', down: 'brg-stok' },
  'brg-satuan': { left: 'brg-kategori', right: 'brg-beli', down: 'brg-balance' },

  'brg-beli': { up: 'brg-barcode', left: 'brg-satuan', right: 'brg-ecer' },
  'brg-ecer': { up: 'brg-poin', left: 'brg-beli', right: 'brg-kulak' },
  'brg-kulak': { up: 'brg-poin', left: 'brg-ecer', right: 'brg-min-kulak' },
  'brg-min-kulak': { up: 'brg-poin', left: 'brg-kulak', right: 'brg-karton' },
  'brg-karton': { up: 'brg-nama', left: 'brg-min-kulak', right: 'brg-min-karton' },
  'brg-min-karton': { up: 'brg-nama', left: 'brg-karton', right: 'brg-stok' },
  'brg-stok': { up: 'brg-kategori', left: 'brg-min-karton', right: 'brg-balance' },
  'brg-balance': { up: 'brg-satuan', left: 'brg-stok' },
};

export function BarangView({
  barangList,
  loading,
  onAddBarang,
  onUpdateBarang,
  onUpdatePoin,
  onDeleteBarang,
  onSeedSampleBarang,
}: BarangViewProps) {
  const [form, setForm] = useState<BarangFormState>(EMPTY_FORM);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [kategoriFilter, setKategoriFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [busy, setBusy] = useState<boolean>(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const formRef = useRef<HTMLElement>(null);

  const kategoriOptions = useMemo(() => {
    const set = new Set<number>(barangList.map((b) => b.id_kategori));
    return Array.from(set).sort((a, b) => a - b);
  }, [barangList]);

  const filteredBarang = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return barangList.filter((item) => {
      if (kategoriFilter !== 'all' && String(item.id_kategori) !== kategoriFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.id_barang.toLowerCase().includes(q) ||
        item.nama_barang.toLowerCase().includes(q)
      );
    });
  }, [barangList, searchQuery, kategoriFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, kategoriFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredBarang.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedBarang = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredBarang.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredBarang, safePage]);

  const focusField = (targetId: BarangFieldId | undefined) => {
    if (!targetId) return;
    let resolvedId: BarangFieldId | undefined = targetId;
    if (resolvedId === 'brg-barcode' && selectedId) {
      resolvedId = 'brg-poin';
    }
    const el = formRef.current?.querySelector<HTMLInputElement>(`#${resolvedId}`);
    if (el && !el.disabled) {
      el.focus();
      el.select();
    }
  };

  const handleFieldKeyDown = (
    fieldId: BarangFieldId,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    const nav = FIELD_NAV_MAP[fieldId];
    const input = e.currentTarget;
    const isNumberInput = input.type === 'number';

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      focusField(nav.down);
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      focusField(nav.up);
      return;
    }

    if (e.key === 'ArrowRight') {
      if (isNumberInput) {
        e.preventDefault();
        focusField(nav.right);
        return;
      }
      const start = input.selectionStart ?? 0;
      const end = input.selectionEnd ?? 0;
      const len = input.value.length;
      const allSelected = start === 0 && end === len;
      const atEnd = start === len && end === len;
      if (allSelected || atEnd) {
        e.preventDefault();
        focusField(nav.right);
      }
      return;
    }

    if (e.key === 'ArrowLeft') {
      if (isNumberInput) {
        e.preventDefault();
        focusField(nav.left);
        return;
      }
      const start = input.selectionStart ?? 0;
      const end = input.selectionEnd ?? 0;
      const len = input.value.length;
      const allSelected = start === 0 && end === len;
      const atStart = start === 0 && end === 0;
      if (allSelected || atStart) {
        e.preventDefault();
        focusField(nav.left);
      }
      return;
    }

    if (e.key === 'Enter' && fieldId === 'brg-barcode') {
      e.preventDefault();
      const raw = sanitizeId(form.id_barang);
      const existing = barangList.find((b) => b.id_barang === raw);
      if (existing) {
        handleSelectRow(existing);
        window.setTimeout(() => focusField('brg-beli'), 20);
      } else {
        focusField('brg-nama');
      }
    }
  };

  const handleSelectRow = (item: Barang) => {
    setSelectedId(item.id_barang);
    setForm({
      id_barang: item.id_barang,
      poin: String(item.poin ?? 0),
      nama_barang: item.nama_barang,
      id_kategori: String(item.id_kategori ?? 0),
      satuan: item.satuan ?? 'Pcs',
      harga_beli: String(item.harga_beli ?? 0),
      harga_jual: String(item.harga_jual ?? 0),
      harga_diskon: String(item.harga_diskon ?? 0),
      mindiskon: String(item.mindiskon ?? 0),
      harga_lain: String(item.harga_lain ?? 0),
      mindiskon2: String(item.mindiskon2 ?? 0),
      persediaan: String(item.persediaan ?? 0),
      balance: String(item.balance ?? 0),
    });
    setMessage(null);
  };

  const handleReset = () => {
    setForm(EMPTY_FORM);
    setSelectedId(null);
    setMessage(null);
  };

  const parsePayload = () => ({
    id_barang: sanitizeId(form.id_barang),
    nama_barang: form.nama_barang.trim(),
    satuan: form.satuan.trim() || 'Pcs',
    harga_beli: Number(form.harga_beli) || 0,
    harga_jual: Number(form.harga_jual) || 0,
    harga_diskon: Number(form.harga_diskon) || 0,
    harga_lain: Number(form.harga_lain) || 0,
    id_kategori: parseInt(form.id_kategori, 10) || 0,
    persediaan: parseInt(form.persediaan, 10) || 0,
    balance: parseInt(form.balance, 10) || 0,
    mindiskon: parseInt(form.mindiskon, 10) || 0,
    mindiskon2: parseInt(form.mindiskon2, 10) || 0,
    poin: Number(form.poin) || 0,
  });

  const handleTambah = async () => {
    const payload = parsePayload();
    const err = validateBarangInput(payload);
    if (err) {
      setMessage({ type: 'error', text: err });
      return;
    }
    if (barangList.some((b) => b.id_barang === payload.id_barang)) {
      setMessage({
        type: 'error',
        text: `Barcode "${payload.id_barang}" sudah terdaftar. Gunakan tombol Ubah untuk memperbarui.`,
      });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await onAddBarang(payload);
      setMessage({ type: 'success', text: `Barang "${payload.nama_barang}" berhasil ditambahkan.` });
      setForm(EMPTY_FORM);
      setSelectedId(null);
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : 'Gagal menambah barang.' });
    } finally {
      setBusy(false);
    }
  };

  const handleUbah = async () => {
    const targetId = selectedId || sanitizeId(form.id_barang);
    if (!targetId) {
      setMessage({ type: 'error', text: 'Pilih barang dari tabel terlebih dahulu.' });
      return;
    }
    const payload = { ...parsePayload(), id_barang: targetId };
    const err = validateBarangInput(payload);
    if (err) {
      setMessage({ type: 'error', text: err });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await onUpdateBarang(payload);
      setMessage({ type: 'success', text: `Data "${payload.nama_barang}" berhasil diubah.` });
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : 'Gagal mengubah barang.' });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdatePoin = async () => {
    const targetId = selectedId || sanitizeId(form.id_barang);
    if (!targetId) {
      setMessage({ type: 'error', text: 'Pilih barang dari tabel untuk memperbarui poin.' });
      return;
    }
    const poinVal = Number(form.poin);
    if (!Number.isFinite(poinVal) || poinVal < 0) {
      setMessage({ type: 'error', text: 'Nilai poin tidak valid.' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await onUpdatePoin(targetId, poinVal);
      setMessage({ type: 'success', text: `Poin untuk "${targetId}" diperbarui menjadi ${poinVal}.` });
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : 'Gagal update poin.' });
    } finally {
      setBusy(false);
    }
  };

  const handleHapus = async () => {
    const targetId = selectedId || sanitizeId(form.id_barang);
    if (!targetId) {
      setMessage({ type: 'error', text: 'Pilih barang dari tabel yang ingin dihapus.' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await onDeleteBarang(targetId);
      setMessage({ type: 'success', text: `Barang "${targetId}" berhasil dihapus.` });
      setForm(EMPTY_FORM);
      setSelectedId(null);
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : 'Gagal menghapus barang.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 p-5 gap-4 overflow-hidden">
      {/* Input Barang Form Card */}
      <section ref={formRef} className="bg-white border border-slate-200 rounded-xl p-5 shrink-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h1 className="font-display text-lg font-semibold text-slate-900">
              Input & Manajemen Barang
            </h1>
            <p className="text-xs text-slate-500">
              Kelola barcode, harga bertingkat (Ecer, Kulak, Karton), persediaan, dan poin · Navigasi keyboard: ↑ ↓ ← → pindah kolom
            </p>
          </div>
          {barangList.length < 30 && !loading && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setMessage(null);
                try {
                  await onSeedSampleBarang();
                  setMessage({
                    type: 'success',
                    text: '30 contoh data barang berhasil ditambahkan.',
                  });
                } catch (e) {
                  setMessage({
                    type: 'error',
                    text: e instanceof Error ? e.message : 'Gagal mengisi contoh barang.',
                  });
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Isi 30 Contoh Barang
            </button>
          )}
        </div>

        {/* Row 1: Barcode, Poin + Update Poin, Nama Barang, Kategori, Satuan */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
          <div className="md:col-span-3">
            <label htmlFor="brg-barcode" className="block text-xs font-medium text-slate-700 mb-1">
              Barcode (ID Barang)
            </label>
            <input
              id="brg-barcode"
              type="text"
              maxLength={MAX_BARANG_ID_LEN}
              disabled={Boolean(selectedId)}
              value={form.id_barang}
              onChange={(e) => setForm({ ...form, id_barang: e.target.value })}
              onKeyDown={(e) => handleFieldKeyDown('brg-barcode', e)}
              placeholder="Contoh: 8991002101"
              className="w-full h-9 px-3 bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="brg-poin" className="block text-xs font-medium text-slate-700 mb-1">
              Poin
            </label>
            <div className="flex gap-2">
              <input
                id="brg-poin"
                type="number"
                min={0}
                step="any"
                value={form.poin}
                onChange={(e) => setForm({ ...form, poin: e.target.value })}
                onKeyDown={(e) => handleFieldKeyDown('brg-poin', e)}
                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700 tabular-nums"
              />
              <button
                type="button"
                disabled={busy || !selectedId}
                onClick={handleUpdatePoin}
                className="px-3 h-9 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                Update Poin
              </button>
            </div>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="brg-nama" className="block text-xs font-medium text-slate-700 mb-1">
              Nama Barang
            </label>
            <input
              id="brg-nama"
              type="text"
              maxLength={MAX_NAMA_BARANG_LEN}
              value={form.nama_barang}
              onChange={(e) => setForm({ ...form, nama_barang: e.target.value })}
              onKeyDown={(e) => handleFieldKeyDown('brg-nama', e)}
              placeholder="Nama produk lengkap"
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="md:col-span-1">
            <label htmlFor="brg-kategori" className="block text-xs font-medium text-slate-700 mb-1">
              Kategori
            </label>
            <input
              id="brg-kategori"
              type="number"
              min={0}
              value={form.id_kategori}
              onChange={(e) => setForm({ ...form, id_kategori: e.target.value })}
              onKeyDown={(e) => handleFieldKeyDown('brg-kategori', e)}
              className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700 tabular-nums"
            />
          </div>

          <div className="md:col-span-1">
            <label htmlFor="brg-satuan" className="block text-xs font-medium text-slate-700 mb-1">
              Satuan
            </label>
            <input
              id="brg-satuan"
              type="text"
              maxLength={MAX_SATUAN_LEN}
              value={form.satuan}
              onChange={(e) => setForm({ ...form, satuan: e.target.value })}
              onKeyDown={(e) => handleFieldKeyDown('brg-satuan', e)}
              placeholder="Pcs"
              className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>

        {/* Row 2: Pricing Tiers & Stock */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3.5">
          <div>
            <label htmlFor="brg-beli" className="block text-xs font-medium text-slate-700 mb-1">
              Harga Beli
            </label>
            <input
              id="brg-beli"
              type="number"
              min={0}
              value={form.harga_beli}
              onChange={(e) => setForm({ ...form, harga_beli: e.target.value })}
              onKeyDown={(e) => handleFieldKeyDown('brg-beli', e)}
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700 tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="brg-ecer" className="block text-xs font-medium text-slate-700 mb-1">
              Harga Ecer
            </label>
            <input
              id="brg-ecer"
              type="number"
              min={0}
              value={form.harga_jual}
              onChange={(e) => setForm({ ...form, harga_jual: e.target.value })}
              onKeyDown={(e) => handleFieldKeyDown('brg-ecer', e)}
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700 tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="brg-kulak" className="block text-xs font-medium text-slate-700 mb-1">
              Harga Kulak
            </label>
            <input
              id="brg-kulak"
              type="number"
              min={0}
              value={form.harga_diskon}
              onChange={(e) => setForm({ ...form, harga_diskon: e.target.value })}
              onKeyDown={(e) => handleFieldKeyDown('brg-kulak', e)}
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700 tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="brg-min-kulak" className="block text-xs font-medium text-slate-700 mb-1">
              Min Qty Kulak
            </label>
            <input
              id="brg-min-kulak"
              type="number"
              min={0}
              value={form.mindiskon}
              onChange={(e) => setForm({ ...form, mindiskon: e.target.value })}
              onKeyDown={(e) => handleFieldKeyDown('brg-min-kulak', e)}
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700 tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="brg-karton" className="block text-xs font-medium text-slate-700 mb-1">
              Harga Karton
            </label>
            <input
              id="brg-karton"
              type="number"
              min={0}
              value={form.harga_lain}
              onChange={(e) => setForm({ ...form, harga_lain: e.target.value })}
              onKeyDown={(e) => handleFieldKeyDown('brg-karton', e)}
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700 tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="brg-min-karton" className="block text-xs font-medium text-slate-700 mb-1">
              Min Qty Karton
            </label>
            <input
              id="brg-min-karton"
              type="number"
              min={0}
              value={form.mindiskon2}
              onChange={(e) => setForm({ ...form, mindiskon2: e.target.value })}
              onKeyDown={(e) => handleFieldKeyDown('brg-min-karton', e)}
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700 tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="brg-stok" className="block text-xs font-medium text-slate-700 mb-1">
              Persediaan
            </label>
            <input
              id="brg-stok"
              type="number"
              min={0}
              value={form.persediaan}
              onChange={(e) => setForm({ ...form, persediaan: e.target.value })}
              onKeyDown={(e) => handleFieldKeyDown('brg-stok', e)}
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700 tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="brg-balance" className="block text-xs font-medium text-slate-700 mb-1">
              Balance
            </label>
            <input
              id="brg-balance"
              type="number"
              value={form.balance}
              onChange={(e) => setForm({ ...form, balance: e.target.value })}
              onKeyDown={(e) => handleFieldKeyDown('brg-balance', e)}
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700 tabular-nums"
            />
          </div>
        </div>

        {/* Search + 4 Action Buttons (Reset, Hapus, Ubah, Tambah) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2.5 flex-1 min-w-[260px] max-w-xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari barcode atau nama barang..."
                className="w-full h-9 pl-9 pr-3 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-teal-700"
              />
            </div>
            <select
              value={kategoriFilter}
              onChange={(e) => setKategoriFilter(e.target.value)}
              className="h-9 px-3 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:border-teal-700"
            >
              <option value="all">Semua Kategori</option>
              {kategoriOptions.map((k) => (
                <option key={k} value={String(k)}>
                  Kategori {k}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 h-9 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              disabled={busy || !selectedId}
              onClick={handleHapus}
              className="inline-flex items-center gap-1.5 px-4 h-9 bg-red-50 hover:bg-red-100 disabled:bg-slate-100 disabled:text-slate-400 text-red-700 text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus
            </button>
            <button
              type="button"
              disabled={busy || !selectedId}
              onClick={handleUbah}
              className="inline-flex items-center gap-1.5 px-4 h-9 bg-amber-50 hover:bg-amber-100 disabled:bg-slate-100 disabled:text-slate-400 text-amber-800 border border-amber-200 disabled:border-transparent text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Pencil className="w-3.5 h-3.5" />
              Ubah
            </button>
            <button
              type="button"
              disabled={busy || Boolean(selectedId)}
              onClick={handleTambah}
              className="inline-flex items-center gap-1.5 px-4 h-9 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4" />
              Tambah
            </button>
          </div>
        </div>

        {message && (
          <div
            className={`px-3.5 py-2 rounded-lg border text-xs flex items-center gap-2 ${
              message.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {message.type === 'success' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
            <span>{message.text}</span>
          </div>
        )}
      </section>

      {/* Inventory Table */}
      <section className="flex-1 bg-white border border-slate-200 rounded-xl flex flex-col min-h-0 overflow-hidden">
        <div className="overflow-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr className="text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Barcode</th>
                <th className="py-2.5 px-4">Nama Barang</th>
                <th className="py-2.5 px-3 text-center">Kat</th>
                <th className="py-2.5 px-3">Satuan</th>
                <th className="py-2.5 px-3 text-right">Harga Beli</th>
                <th className="py-2.5 px-3 text-right">Harga Ecer</th>
                <th className="py-2.5 px-3 text-right">Harga Kulak</th>
                <th className="py-2.5 px-3 text-right">Harga Karton</th>
                <th className="py-2.5 px-3 text-right">Persediaan</th>
                <th className="py-2.5 px-4 text-right">Poin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-sm text-slate-500">
                    Memuat data barang...
                  </td>
                </tr>
              ) : filteredBarang.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center">
                    <PackagePlus className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-700">
                      {barangList.length === 0
                        ? 'Belum ada data barang tersimpan'
                        : 'Tidak ada barang yang cocok dengan pencarian'}
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedBarang.map((item) => {
                  const isSelected = selectedId === item.id_barang;
                  return (
                    <tr
                      key={item.id_barang}
                      onClick={() => handleSelectRow(item)}
                      className={`transition-colors cursor-pointer ${
                        isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-700 tabular-nums">
                        {item.id_barang}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {item.nama_barang}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-xs text-slate-600 tabular-nums">
                        {item.id_kategori}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600">
                        {item.satuan || 'Pcs'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                        Rp {formatRupiah(item.harga_beli)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        Rp {formatRupiah(item.harga_jual)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        Rp {formatRupiah(item.harga_diskon)}
                        {item.mindiskon > 0 && (
                          <span className="text-slate-400 ml-1">(≥{item.mindiskon})</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        Rp {formatRupiah(item.harga_lain)}
                        {item.mindiskon2 > 0 && (
                          <span className="text-slate-400 ml-1">(≥{item.mindiskon2})</span>
                        )}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono text-xs font-semibold tabular-nums ${
                          item.persediaan <= 5 ? 'text-amber-700' : 'text-slate-800'
                        }`}
                      >
                        {item.persediaan}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-teal-700 tabular-nums">
                        {item.poin ?? 0}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar (10 items per page) */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-600 tabular-nums">
            {filteredBarang.length === 0
              ? '0 barang'
              : `Menampilkan ${(safePage - 1) * ITEMS_PER_PAGE + 1}–${Math.min(
                  safePage * ITEMS_PER_PAGE,
                  filteredBarang.length
                )} dari ${filteredBarang.length} barang`}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 h-8 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:hover:bg-white transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Sebelumnya
            </button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                .filter(
                  (page) =>
                    page === 1 ||
                    page === totalPages ||
                    Math.abs(page - safePage) <= 1
                )
                .reduce<(number | 'ellipsis')[]>((acc, page, idx, arr) => {
                  if (idx > 0 && page - arr[idx - 1] > 1) {
                    acc.push('ellipsis');
                  }
                  acc.push(page);
                  return acc;
                }, [])
                .map((entry, idx) =>
                  entry === 'ellipsis' ? (
                    <span key={`el-${idx}`} className="px-1.5 text-xs text-slate-400">
                      ...
                    </span>
                  ) : (
                    <button
                      key={entry}
                      type="button"
                      onClick={() => setCurrentPage(entry)}
                      className={`min-w-8 h-8 px-2 rounded-lg text-xs font-mono font-medium transition-colors tabular-nums cursor-pointer ${
                        entry === safePage
                          ? 'bg-teal-700 text-white'
                          : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {entry}
                    </button>
                  )
                )}
            </div>

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 h-8 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:hover:bg-white transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              Berikutnya
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
