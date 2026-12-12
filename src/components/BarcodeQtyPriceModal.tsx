import { useEffect, useRef, useState } from 'react';
import { Check, Minus, Plus, X } from 'lucide-react';
import type { Barang, TierHarga } from '../types/pos';
import { formatRupiah, resolvePriceTier } from '../lib/validation';

interface BarcodeQtyPriceModalProps {
  barang: Barang | null;
  existingCartQty?: number;
  initialQty?: number;
  initialTier?: TierHarga;
  mode?: 'add' | 'edit';
  onConfirm: (payload: {
    barang: Barang;
    qty: number;
    tier: TierHarga;
    hargaSatuan: number;
    lockTier: boolean;
  }) => void;
  onClose: () => void;
}

export function BarcodeQtyPriceModal({
  barang,
  existingCartQty = 0,
  initialQty = 1,
  initialTier,
  mode = 'add',
  onConfirm,
  onClose,
}: BarcodeQtyPriceModalProps) {
  const [qtyInput, setQtyInput] = useState<string>(String(initialQty));
  const [selectedTier, setSelectedTier] = useState<TierHarga>(initialTier || 'ecer');
  const [manualOverride, setManualOverride] = useState<boolean>(Boolean(initialTier));
  const [error, setError] = useState<string | null>(null);

  const qtyInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!barang) return;
    const startQty = Math.max(1, initialQty);
    setQtyInput(String(startQty));
    if (initialTier) {
      setSelectedTier(initialTier);
      setManualOverride(true);
    } else {
      const auto = resolvePriceTier(barang, startQty + existingCartQty);
      setSelectedTier(auto.tier);
      setManualOverride(false);
    }
    setError(null);
    const timer = window.setTimeout(() => {
      qtyInputRef.current?.focus();
      qtyInputRef.current?.select();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [barang, initialQty, initialTier, existingCartQty]);

  useEffect(() => {
    if (!barang) return;
    const tiers: TierHarga[] = ['ecer', 'kulak', 'karton'];
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        setManualOverride(true);
        setSelectedTier((prev) => tiers[Math.min(2, tiers.indexOf(prev) + 1)]);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        setManualOverride(true);
        setSelectedTier((prev) => tiers[Math.max(0, tiers.indexOf(prev) - 1)]);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [barang, onClose]);

  if (!barang) return null;

  const parsedQty = Math.max(0, parseInt(qtyInput, 10) || 0);
  const maxAllowed =
    mode === 'add' ? Math.max(0, barang.persediaan - existingCartQty) : barang.persediaan;

  const priceOptions: {
    tier: TierHarga;
    label: string;
    sublabel: string;
    price: number;
    hint: string;
  }[] = [
    {
      tier: 'ecer',
      label: 'Harga 1',
      sublabel: 'Ecer',
      price: barang.harga_jual,
      hint: 'Pembelian satuan',
    },
    {
      tier: 'kulak',
      label: 'Harga 2',
      sublabel: 'Kulak',
      price: barang.harga_diskon,
      hint: barang.mindiskon > 0 ? `Min. ${barang.mindiskon} ${barang.satuan || 'Pcs'}` : 'Harga grosir',
    },
    {
      tier: 'karton',
      label: 'Harga 3',
      sublabel: 'Karton',
      price: barang.harga_lain,
      hint: barang.mindiskon2 > 0 ? `Min. ${barang.mindiskon2} ${barang.satuan || 'Pcs'}` : 'Harga karton',
    },
  ];

  const getPriceForTier = (tier: TierHarga): number => {
    if (tier === 'karton') return barang.harga_lain;
    if (tier === 'kulak') return barang.harga_diskon;
    return barang.harga_jual;
  };

  const activePrice = getPriceForTier(selectedTier);
  const subtotal = parsedQty * activePrice;

  const handleQtyChange = (nextVal: string) => {
    setQtyInput(nextVal);
    setError(null);
    const num = parseInt(nextVal, 10);
    if (!manualOverride && Number.isFinite(num) && num > 0) {
      const effectiveQty = mode === 'add' ? num + existingCartQty : num;
      const auto = resolvePriceTier(barang, effectiveQty);
      setSelectedTier(auto.tier);
    }
  };

  const stepQty = (delta: number) => {
    const next = Math.max(1, (parsedQty || 1) + delta);
    handleQtyChange(String(next));
  };

  const handleSelectTier = (tier: TierHarga) => {
    setSelectedTier(tier);
    setManualOverride(true);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedQty <= 0) {
      setError('Jumlah barang minimal 1.');
      qtyInputRef.current?.focus();
      return;
    }
    if (parsedQty > maxAllowed) {
      setError(
        maxAllowed <= 0
          ? `Stok ${barang.nama_barang} sudah habis di keranjang.`
          : `Jumlah melebihi sisa stok tersedia (${maxAllowed} ${barang.satuan || 'Pcs'}).`
      );
      qtyInputRef.current?.focus();
      return;
    }
    onConfirm({
      barang,
      qty: parsedQty,
      tier: selectedTier,
      hargaSatuan: activePrice,
      lockTier: manualOverride,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qty-price-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-7 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="qty-price-modal-title"
              className="font-display text-2xl sm:text-3xl font-bold text-slate-900 leading-snug"
            >
              {barang.nama_barang}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-base text-slate-600">
              <span className="font-mono font-medium">{barang.id_barang}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold tabular-nums">
                Stok: {barang.persediaan} {barang.satuan || 'Pcs'}
              </span>
              {existingCartQty > 0 && mode === 'add' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-teal-700 font-semibold tabular-nums">
                    Di keranjang: {existingCartQty}
                  </span>
                </>
              )}
              {(barang.poin || 0) > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">+{barang.poin} poin/item</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors shrink-0 cursor-pointer"
            aria-label="Tutup dialog"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-7 space-y-6">
          {/* Input Qty */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <label htmlFor="modal-qty-input" className="text-base font-bold text-slate-800">
                {mode === 'edit' ? 'Ubah Jumlah (Qty)' : 'Masukkan Jumlah (Qty)'}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleQtyChange('1')}
                  className="px-4 py-2 text-sm font-mono font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  1
                </button>
                {barang.mindiskon > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setManualOverride(false);
                      handleQtyChange(String(barang.mindiskon));
                      setSelectedTier('kulak');
                    }}
                    className="px-4 py-2 text-sm font-mono font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors cursor-pointer"
                  >
                    Kulak ({barang.mindiskon})
                  </button>
                )}
                {barang.mindiskon2 > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setManualOverride(false);
                      handleQtyChange(String(barang.mindiskon2));
                      setSelectedTier('karton');
                    }}
                    className="px-4 py-2 text-sm font-mono font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors cursor-pointer"
                  >
                    Karton ({barang.mindiskon2})
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => stepQty(-1)}
                className="w-16 h-16 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-xl transition-colors shrink-0 cursor-pointer"
                aria-label="Kurangi qty"
              >
                <Minus className="w-6 h-6" />
              </button>
              <input
                ref={qtyInputRef}
                id="modal-qty-input"
                type="number"
                min={1}
                value={qtyInput}
                onChange={(e) => handleQtyChange(e.target.value)}
                className="flex-1 h-16 px-4 bg-white border-2 border-slate-300 rounded-xl font-mono text-4xl font-bold text-center text-slate-900 focus:outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15 tabular-nums"
              />
              <button
                type="button"
                onClick={() => stepQty(1)}
                className="w-16 h-16 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-xl transition-colors shrink-0 cursor-pointer"
                aria-label="Tambah qty"
              >
                <Plus className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* Pilihan Harga 1, Harga 2, Harga 3 */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-base font-bold text-slate-800">
                Pilih Tingkatan Harga (← / →)
              </span>
              {manualOverride && (
                <button
                  type="button"
                  onClick={() => {
                    setManualOverride(false);
                    const auto = resolvePriceTier(
                      barang,
                      mode === 'add' ? (parsedQty || 1) + existingCartQty : parsedQty || 1
                    );
                    setSelectedTier(auto.tier);
                  }}
                  className="text-sm font-semibold text-teal-700 hover:underline cursor-pointer"
                >
                  Otomatis sesuai Qty
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {priceOptions.map((opt) => {
                const isSelected = selectedTier === opt.tier;
                return (
                  <button
                    key={opt.tier}
                    type="button"
                    onClick={() => handleSelectTier(opt.tier)}
                    className={`p-5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between gap-3 min-h-[130px] ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50/80 ring-4 ring-teal-700/15'
                        : 'border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-base font-bold ${
                          isSelected ? 'text-teal-900' : 'text-slate-800'
                        }`}
                      >
                        {opt.label} · {opt.sublabel}
                      </span>
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center border-2 shrink-0 ${
                          isSelected
                            ? 'bg-teal-700 border-teal-700 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-4 h-4" />}
                      </span>
                    </div>

                    <div>
                      <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                        Rp {formatRupiah(opt.price)}
                      </div>
                      <div className="text-sm text-slate-600 mt-1">{opt.hint}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          {/* Subtotal Preview & Actions */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-600">
                Subtotal ({parsedQty} {barang.satuan || 'Pcs'})
              </div>
              <div className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
                Rp {formatRupiah(subtotal)}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-6 h-13 bg-slate-100 hover:bg-slate-200 text-slate-800 text-base font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Batal (Esc)
              </button>
              <button
                type="submit"
                className="px-7 h-13 bg-teal-700 hover:bg-teal-800 text-white text-base font-bold rounded-xl transition-colors cursor-pointer"
              >
                {mode === 'edit' ? 'Simpan Perubahan' : 'Masukkan ke Keranjang'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
