import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  CheckCircle2,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { Barang, CartItem, Pelanggan, TierHarga } from '../types/pos';
import { formatRupiah, formatTierLabel, resolvePriceTier } from '../lib/validation';
import { BarcodeQtyPriceModal } from './BarcodeQtyPriceModal';
import { BarangSearchModal } from './BarangSearchModal';

interface KasirViewProps {
  barangList: Barang[];
  pelangganList: Pelanggan[];
  activeCashier: string;
  loadingBarang: boolean;
  receiptOpen?: boolean;
  onOpenBarangTab: () => void;
  onCheckout: (payload: {
    cart: CartItem[];
    total: number;
    bayar: number;
    kembali: number;
    totalPoin: number;
    pelanggan: Pelanggan | null;
  }) => Promise<void>;
}

export function KasirView({
  barangList,
  pelangganList,
  activeCashier,
  loadingBarang,
  receiptOpen = false,
  onOpenBarangTab,
  onCheckout,
}: KasirViewProps) {
  const [clock, setClock] = useState<string>(() =>
    new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date())
  );
  const [registerActive, setRegisterActive] = useState<boolean>(true);
  const [barcodeInput, setBarcodeInput] = useState<string>('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [selectedPelangganId, setSelectedPelangganId] = useState<string>('');
  const [pelangganSearch, setPelangganSearch] = useState<string>('');
  const [pelangganDropdownOpen, setPelangganDropdownOpen] = useState<boolean>(false);
  const [bayarInput, setBayarInput] = useState<string>('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [modalState, setModalState] = useState<{
    barang: Barang;
    mode: 'add' | 'edit';
    initialQty: number;
    initialTier?: TierHarga;
  } | null>(null);
  const [searchModalOpen, setSearchModalOpen] = useState<boolean>(false);

  const barcodeRef = useRef<HTMLInputElement>(null);
  const bayarRef = useRef<HTMLInputElement>(null);
  const pelangganBoxRef = useRef<HTMLDivElement>(null);
  const prevReceiptOpenRef = useRef<boolean>(receiptOpen);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClock(
        new Intl.DateTimeFormat('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }).format(new Date())
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    barcodeRef.current?.focus();
  }, []);

  // Refocus barcode input whenever receipt modal closes after a completed transaction
  useEffect(() => {
    if (prevReceiptOpenRef.current && !receiptOpen) {
      window.setTimeout(() => {
        barcodeRef.current?.focus();
      }, 40);
    }
    prevReceiptOpenRef.current = receiptOpen;
  }, [receiptOpen]);

  // Close pelanggan dropdown on outside click
  useEffect(() => {
    if (!pelangganDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (pelangganBoxRef.current && !pelangganBoxRef.current.contains(e.target as Node)) {
        setPelangganDropdownOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, [pelangganDropdownOpen]);

  const selectedPelanggan = useMemo(
    () => pelangganList.find((p) => p.id_pelanggan === selectedPelangganId) || null,
    [pelangganList, selectedPelangganId]
  );

  const filteredPelanggan = useMemo(() => {
    const q = pelangganSearch.trim().toLowerCase();
    if (!q) return pelangganList.slice(0, 20);
    return pelangganList
      .filter(
        (p) =>
          p.nama.toLowerCase().includes(q) ||
          (p.no_hp || '').toLowerCase().includes(q) ||
          p.id_pelanggan.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [pelangganList, pelangganSearch]);

  const totalBelanja = useMemo(
    () => cart.reduce((acc, item) => acc + item.subtotal, 0),
    [cart]
  );

  const totalQty = useMemo(
    () => cart.reduce((acc, item) => acc + item.qty, 0),
    [cart]
  );

  const totalPoin = useMemo(
    () => cart.reduce((acc, item) => acc + (item.barang.poin || 0) * item.qty, 0),
    [cart]
  );

  const bayarNumber = useMemo(() => {
    const parsed = Number(bayarInput.replace(/[^0-9]/g, ''));
    return Number.isFinite(parsed) ? parsed : 0;
  }, [bayarInput]);

  const kembali = bayarNumber - totalBelanja;

  const suggestions = useMemo(() => {
    const q = barcodeInput.trim().toLowerCase();
    if (!q) return [];
    return barangList
      .filter(
        (b) =>
          b.id_barang.toLowerCase().includes(q) ||
          b.nama_barang.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [barcodeInput, barangList]);

  const openScanPopup = (item: Barang) => {
    if (!registerActive) {
      setFeedback({ type: 'error', text: 'Kasir sedang dalam mode Hold. Aktifkan kasir terlebih dahulu.' });
      return;
    }
    const existingRow = cart.find((c) => c.barang.id_barang === item.id_barang);
    const existingQty = existingRow ? existingRow.qty : 0;
    const remaining = item.persediaan - existingQty;

    if (item.persediaan <= 0 || remaining <= 0) {
      setFeedback({
        type: 'error',
        text:
          item.persediaan <= 0
            ? `Stok ${item.nama_barang} habis (0). Perbarui persediaan di menu Barang.`
            : `Stok ${item.nama_barang} sudah maksimal di keranjang (${item.persediaan}).`,
      });
      return;
    }

    setFeedback(null);
    setModalState({
      barang: item,
      mode: 'add',
      initialQty: 1,
      initialTier: existingRow?.lock_tier ? existingRow.tier_harga : undefined,
    });
  };

  const openEditPopup = (row: CartItem) => {
    setFeedback(null);
    setModalState({
      barang: row.barang,
      mode: 'edit',
      initialQty: row.qty,
      initialTier: row.tier_harga,
    });
  };

  const handleModalConfirm = ({
    barang,
    qty,
    tier,
    hargaSatuan,
    lockTier,
  }: {
    barang: Barang;
    qty: number;
    tier: TierHarga;
    hargaSatuan: number;
    lockTier: boolean;
  }) => {
    setFeedback(null);
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.barang.id_barang === barang.id_barang);
      if (modalState?.mode === 'edit' && idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          barang,
          qty,
          harga_satuan: hargaSatuan,
          tier_harga: tier,
          subtotal: hargaSatuan * qty,
          lock_tier: lockTier,
        };
        return updated;
      }

      if (idx >= 0) {
        const current = prev[idx];
        const nextQty = current.qty + qty;
        const updated = [...prev];
        updated[idx] = {
          barang,
          qty: nextQty,
          harga_satuan: hargaSatuan,
          tier_harga: tier,
          subtotal: hargaSatuan * nextQty,
          lock_tier: lockTier,
        };
        return updated;
      }

      return [
        ...prev,
        {
          barang,
          qty,
          harga_satuan: hargaSatuan,
          tier_harga: tier,
          subtotal: hargaSatuan * qty,
          lock_tier: lockTier,
        },
      ];
    });
    setSelectedRowId(barang.id_barang);
    setModalState(null);
    setBarcodeInput('');
    window.setTimeout(() => barcodeRef.current?.focus(), 30);
  };

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = barcodeInput.trim();
    if (!raw) return;

    const exact = barangList.find(
      (b) => b.id_barang.toLowerCase() === raw.toLowerCase()
    );
    if (exact) {
      openScanPopup(exact);
      return;
    }
    if (suggestions.length === 1) {
      openScanPopup(suggestions[0]);
      return;
    }
    setFeedback({
      type: 'error',
      text: `Barang dengan kode "${raw}" tidak ditemukan.`,
    });
  };

  const updateCartQty = (idBarang: string, nextQty: number) => {
    setFeedback(null);
    if (nextQty <= 0) {
      removeCartItem(idBarang);
      return;
    }
    setCart((prev) =>
      prev.map((row) => {
        if (row.barang.id_barang !== idBarang) return row;
        if (nextQty > row.barang.persediaan) {
          setFeedback({
            type: 'error',
            text: `Stok ${row.barang.nama_barang} maksimal ${row.barang.persediaan}.`,
          });
          return row;
        }
        if (row.lock_tier) {
          return {
            ...row,
            qty: nextQty,
            subtotal: row.harga_satuan * nextQty,
          };
        }
        const { price, tier } = resolvePriceTier(row.barang, nextQty);
        return {
          ...row,
          qty: nextQty,
          harga_satuan: price,
          tier_harga: tier,
          subtotal: price * nextQty,
        };
      })
    );
  };

  const removeCartItem = (idBarang: string) => {
    setCart((prev) => prev.filter((row) => row.barang.id_barang !== idBarang));
    if (selectedRowId === idBarang) {
      setSelectedRowId(null);
    }
  };

  const handleReset = () => {
    setCart([]);
    setSelectedRowId(null);
    setBayarInput('');
    setSelectedPelangganId('');
    setPelangganSearch('');
    setPelangganDropdownOpen(false);
    setFeedback(null);
    barcodeRef.current?.focus();
  };

  const handleHapusSelected = () => {
    if (!selectedRowId) {
      setFeedback({ type: 'error', text: 'Pilih baris barang di tabel untuk dihapus.' });
      return;
    }
    removeCartItem(selectedRowId);
  };

  const handleProcessCheckout = async () => {
    if (!registerActive) {
      setFeedback({ type: 'error', text: 'Aktifkan status kasir sebelum memproses pembayaran.' });
      return;
    }
    if (cart.length === 0) {
      setFeedback({ type: 'error', text: 'Keranjang masih kosong.' });
      return;
    }
    if (bayarNumber < totalBelanja) {
      setFeedback({ type: 'error', text: 'Nominal bayar masih kurang dari total belanja.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const pelanggan = pelangganList.find((p) => p.id_pelanggan === selectedPelangganId) || null;
      await onCheckout({
        cart,
        total: totalBelanja,
        bayar: bayarNumber,
        kembali,
        totalPoin,
        pelanggan,
      });
      setCart([]);
      setSelectedRowId(null);
      setBayarInput('');
      setSelectedPelangganId('');
      setPelangganSearch('');
      setPelangganDropdownOpen(false);
      setFeedback({ type: 'success', text: 'Transaksi berhasil disimpan dan stok diperbarui.' });
      window.setTimeout(() => barcodeRef.current?.focus(), 30);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan transaksi.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        setSearchModalOpen(false);
        setModalState(null);
        setPelangganDropdownOpen(false);
        barcodeRef.current?.focus();
        return;
      }
      if (e.key === 'F8') {
        e.preventDefault();
        handleReset();
        return;
      }

      if (searchModalOpen || modalState || receiptOpen) {
        return;
      }

      const activeEl = document.activeElement;
      if (activeEl?.tagName === 'SELECT' || pelangganBoxRef.current?.contains(activeEl)) {
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (activeEl === bayarRef.current) {
          barcodeRef.current?.focus();
          barcodeRef.current?.select();
        } else {
          setSearchModalOpen(true);
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        bayarRef.current?.focus();
        bayarRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50">
      {/* Sub-header greeting & live clock */}
      <div className="bg-white border-b border-slate-200 px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 text-sm">
          <span className="font-semibold text-slate-900">
            Halo {activeCashier}, Selamat Bekerja
          </span>
          <span className="text-slate-300" aria-hidden="true">|</span>
          <span className="font-mono text-slate-600 tabular-nums">{clock}</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500">
            ↑ Cari Barang · ↓ Bayar · F2 Barcode · F8 Reset
          </span>
          <button
            type="button"
            onClick={() => setRegisterActive((v) => !v)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              registerActive
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
            }`}
          >
            {registerActive ? 'Status: Active' : 'Status: Hold'}
          </button>
        </div>
      </div>

      {/* Main full-screen split workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left: Barcode input + Transaction table */}
        <div className="flex-1 flex flex-col min-h-0 p-5 gap-4 overflow-hidden">
          <div className="relative">
            <form onSubmit={handleBarcodeSubmit} className="flex gap-3">
              <div className="relative flex-1">
                <Barcode className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={barcodeRef}
                  id="pos-barcode-input"
                  type="text"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="Scan barcode atau ketik nama barang lalu tekan Enter..."
                  className="w-full h-11 pl-11 pr-4 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  autoComplete="off"
                />
              </div>
              <button
                type="submit"
                className="px-5 h-11 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Tambah
              </button>
              <button
                type="button"
                onClick={() => setSearchModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 h-11 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                Cari (↑)
              </button>
            </form>

            {/* Quick search dropdown */}
            {suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-12 z-30 bg-white border border-slate-200 rounded-lg shadow-lg divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {suggestions.map((item) => (
                  <button
                    key={item.id_barang}
                    type="button"
                    onClick={() => openScanPopup(item)}
                    className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {item.nama_barang}
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        {item.id_barang} · Stok {item.persediaan} {item.satuan || 'Pcs'}
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-teal-700 tabular-nums shrink-0">
                      Rp {formatRupiah(item.harga_jual)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {feedback && (
            <div
              className={`px-4 py-2.5 rounded-lg border text-sm flex items-center gap-2 shrink-0 ${
                feedback.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {feedback.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Cart Table */}
          <div className="flex-1 bg-white border border-slate-200 rounded-xl flex flex-col min-h-0 overflow-hidden">
            <div className="overflow-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                  <tr className="text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Barcode</th>
                    <th className="py-3 px-3 text-right">Poin</th>
                    <th className="py-3 px-4">Nama Barang</th>
                    <th className="py-3 px-4 text-center">Jumlah</th>
                    <th className="py-3 px-4 text-right">Harga Jual</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-3 text-center w-14">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {cart.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-16 px-6 text-center">
                        <div className="max-w-sm mx-auto space-y-2">
                          <Search className="w-8 h-8 text-slate-300 mx-auto" />
                          <p className="text-sm font-medium text-slate-700">
                            Belum ada barang di transaksi ini
                          </p>
                          <p className="text-xs text-slate-500">
                            {loadingBarang
                              ? 'Memuat daftar barang dari database...'
                              : barangList.length === 0
                              ? 'Daftar barang masih kosong. Tambahkan barang terlebih dahulu.'
                              : 'Scan barcode atau ketik nama barang pada kolom di atas untuk mulai transaksi.'}
                          </p>
                          {!loadingBarang && barangList.length === 0 && (
                            <button
                              type="button"
                              onClick={onOpenBarangTab}
                              className="mt-2 px-4 py-2 bg-teal-700 text-white text-xs font-medium rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
                            >
                              Buka Input Barang
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    cart.map((row) => {
                      const isSelected = selectedRowId === row.barang.id_barang;
                      return (
                        <tr
                          key={row.barang.id_barang}
                          onClick={() => setSelectedRowId(row.barang.id_barang)}
                          className={`transition-colors cursor-pointer ${
                            isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-600 tabular-nums">
                            {row.barang.id_barang}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                            {(row.barang.poin || 0) * row.qty}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-medium text-slate-900">
                              {row.barang.nama_barang}
                            </div>
                            <div className="text-xs text-slate-500">
                              Harga {formatTierLabel(row.tier_harga)} · Stok {row.barang.persediaan} {row.barang.satuan || 'Pcs'}
                            </div>
                          </td>
                          <td className="py-2.5 px-4" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center border border-slate-200 rounded-lg bg-white mx-auto">
                              <button
                                type="button"
                                onClick={() => updateCartQty(row.barang.id_barang, row.qty - 1)}
                                className="w-8 h-8 flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-l-lg cursor-pointer"
                                aria-label="Kurangi jumlah"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                max={row.barang.persediaan}
                                value={row.qty}
                                onChange={(e) =>
                                  updateCartQty(
                                    row.barang.id_barang,
                                    Math.max(1, parseInt(e.target.value, 10) || 1)
                                  )
                                }
                                className="w-12 h-8 text-center font-mono text-xs font-semibold text-slate-900 focus:outline-none tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() => updateCartQty(row.barang.id_barang, row.qty + 1)}
                                className="w-8 h-8 flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-r-lg cursor-pointer"
                                aria-label="Tambah jumlah"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-slate-700 tabular-nums" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => openEditPopup(row)}
                              className="inline-flex flex-col items-end hover:text-teal-700 transition-colors cursor-pointer"
                              title="Klik untuk ubah Harga 1 / 2 / 3 atau Qty"
                            >
                              <span>Rp {formatRupiah(row.harga_satuan)}</span>
                              <span className="text-[11px] font-sans text-teal-700 underline decoration-dotted">
                                {row.tier_harga === 'ecer'
                                  ? 'Harga 1 · Ecer'
                                  : row.tier_harga === 'kulak'
                                  ? 'Harga 2 · Kulak'
                                  : 'Harga 3 · Karton'}
                              </span>
                            </button>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            Rp {formatRupiah(row.subtotal)}
                          </td>
                          <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => removeCartItem(row.barang.id_barang)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                              aria-label={`Hapus ${row.barang.nama_barang}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Payment & Total Panel */}
        <aside className="w-full lg:w-[390px] xl:w-[420px] bg-white border-t lg:border-t-0 lg:border-l border-slate-200 p-6 flex flex-col justify-between gap-5 shrink-0">
          <div className="space-y-5">
            {/* Hero Total Display */}
            <div className="bg-slate-900 text-white rounded-xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Total Belanja</span>
                <span className="tabular-nums">
                  {totalQty} item · +{totalPoin} poin
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="text-lg font-medium text-slate-400">Rp</span>
                <span className="font-mono text-4xl font-bold tracking-tight tabular-nums">
                  {formatRupiah(totalBelanja)}
                </span>
              </div>
            </div>

            {/* Searchable Pelanggan selector */}
            <div ref={pelangganBoxRef} className="relative">
              <label htmlFor="kasir-pelanggan-search" className="block text-xs font-medium text-slate-600 mb-1.5">
                Pelanggan (Opsional untuk Poin)
              </label>

              {selectedPelanggan ? (
                <div className="h-10 px-3 bg-teal-50/70 border border-teal-200 rounded-lg flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <User className="w-4 h-4 text-teal-700 shrink-0" />
                    <span className="font-medium text-slate-900 truncate">
                      {selectedPelanggan.nama}
                    </span>
                    <span className="text-xs font-mono text-teal-700 shrink-0">
                      ({selectedPelanggan.poin} poin)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPelangganId('');
                      setPelangganSearch('');
                      setPelangganDropdownOpen(true);
                    }}
                    className="p-1 text-slate-500 hover:text-slate-800 rounded cursor-pointer"
                    aria-label="Hapus pilihan pelanggan"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="kasir-pelanggan-search"
                    type="text"
                    value={pelangganSearch}
                    onFocus={() => setPelangganDropdownOpen(true)}
                    onChange={(e) => {
                      setPelangganSearch(e.target.value);
                      setPelangganDropdownOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setPelangganDropdownOpen(false);
                      } else if (e.key === 'Enter' && filteredPelanggan.length > 0) {
                        e.preventDefault();
                        const first = filteredPelanggan[0];
                        setSelectedPelangganId(first.id_pelanggan);
                        setPelangganSearch('');
                        setPelangganDropdownOpen(false);
                      }
                    }}
                    placeholder="Cari nama / no. HP pelanggan (Umum)..."
                    autoComplete="off"
                    className="w-full h-10 pl-9 pr-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                  />
                </div>
              )}

              {pelangganDropdownOpen && !selectedPelanggan && (
                <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 bg-white border border-slate-200 rounded-lg shadow-lg max-h-52 overflow-y-auto divide-y divide-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPelangganId('');
                      setPelangganSearch('');
                      setPelangganDropdownOpen(false);
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Umum (Tanpa Member)
                  </button>
                  {filteredPelanggan.length === 0 ? (
                    <div className="px-3 py-2.5 text-xs text-slate-500">
                      Pelanggan tidak ditemukan.
                    </div>
                  ) : (
                    filteredPelanggan.map((p) => (
                      <button
                        key={p.id_pelanggan}
                        type="button"
                        onClick={() => {
                          setSelectedPelangganId(p.id_pelanggan);
                          setPelangganSearch('');
                          setPelangganDropdownOpen(false);
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">{p.nama}</div>
                          {p.no_hp && (
                            <div className="text-[11px] font-mono text-slate-500">{p.no_hp}</div>
                          )}
                        </div>
                        <span className="text-xs font-mono text-teal-700 shrink-0">
                          {p.poin} poin
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Pembayaran */}
            <div className="space-y-2.5">
              <label htmlFor="kasir-bayar" className="block text-xs font-medium text-slate-600">
                Uang Bayar (Rp) · <span className="text-slate-400">Tekan ↑ untuk ke Barcode</span>
              </label>
              <input
                ref={bayarRef}
                id="kasir-bayar"
                type="text"
                inputMode="numeric"
                value={bayarInput ? formatRupiah(bayarNumber) : ''}
                onChange={(e) => setBayarInput(e.target.value.replace(/[^0-9]/g, ''))}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    e.stopPropagation();
                    barcodeRef.current?.focus();
                    barcodeRef.current?.select();
                    return;
                  }
                  if (e.key === 'Enter' && cart.length > 0 && bayarNumber >= totalBelanja && !submitting) {
                    e.preventDefault();
                    void handleProcessCheckout();
                  }
                }}
                placeholder="0"
                className="w-full h-12 px-4 bg-white border border-slate-300 rounded-lg font-mono text-xl font-semibold text-right text-slate-900 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 tabular-nums"
              />
              <div className="grid grid-cols-5 gap-1.5">
                <button
                  type="button"
                  onClick={() => setBayarInput(String(totalBelanja))}
                  className="py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  Pas
                </button>
                {[10000, 20000, 50000, 100000].map((nom) => (
                  <button
                    key={nom}
                    type="button"
                    onClick={() => setBayarInput(String(nom))}
                    className="py-2 text-xs font-mono font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors tabular-nums cursor-pointer"
                  >
                    {nom / 1000}rb
                  </button>
                ))}
              </div>
            </div>

            {/* Kembali */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-600">Kembali</span>
              <span
                className={`font-mono text-2xl font-bold tabular-nums ${
                  bayarNumber === 0
                    ? 'text-slate-400'
                    : kembali >= 0
                    ? 'text-emerald-700'
                    : 'text-red-600'
                }`}
              >
                Rp {formatRupiah(Math.max(0, kembali))}
                {bayarNumber > 0 && kembali < 0 ? ` (Kurang ${formatRupiah(Math.abs(kembali))})` : ''}
              </span>
            </div>
          </div>

          {/* Action Buttons matching Screenshot 1 */}
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={submitting || cart.length === 0 || bayarNumber < totalBelanja}
              onClick={handleProcessCheckout}
              className="w-full h-12 inline-flex items-center justify-center gap-2 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Printer className="w-4 h-4" />
              {submitting ? 'Menyimpan Transaksi...' : 'Cetak & Simpan Transaksi'}
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleReset}
                className="h-10 inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>
              <button
                type="button"
                onClick={handleHapusSelected}
                disabled={!selectedRowId}
                className="h-10 inline-flex items-center justify-center gap-2 bg-red-50 hover:bg-red-100 disabled:bg-slate-100 disabled:text-slate-400 text-red-700 text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Trash2 className="w-4 h-4" />
                Hapus
              </button>
            </div>
          </div>
        </aside>
      </div>

      <BarcodeQtyPriceModal
        barang={modalState?.barang || null}
        mode={modalState?.mode || 'add'}
        existingCartQty={
          modalState
            ? cart.find((c) => c.barang.id_barang === modalState.barang.id_barang)?.qty || 0
            : 0
        }
        initialQty={modalState?.initialQty || 1}
        initialTier={modalState?.initialTier}
        onConfirm={handleModalConfirm}
        onClose={() => {
          setModalState(null);
          window.setTimeout(() => barcodeRef.current?.focus(), 30);
        }}
      />

      <BarangSearchModal
        open={searchModalOpen}
        barangList={barangList}
        onSelect={(item) => {
          setSearchModalOpen(false);
          openScanPopup(item);
        }}
        onClose={() => {
          setSearchModalOpen(false);
          window.setTimeout(() => barcodeRef.current?.focus(), 30);
        }}
      />
    </div>
  );
}
