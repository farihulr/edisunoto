import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import type { Transaksi, TransaksiItem } from '../types/pos';
import { formatRupiah, formatTierLabel, formatTimestamp } from '../lib/validation';

interface ReceiptModalProps {
  open: boolean;
  storeName: string;
  storeAddress: string;
  transaksi: Transaksi | null;
  items: TransaksiItem[];
  onClose: () => void;
}

export function ReceiptModal({
  open,
  storeName,
  storeAddress,
  transaksi,
  items,
  onClose,
}: ReceiptModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !transaksi) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-dialog-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 id="receipt-dialog-title" className="font-display text-base font-semibold text-slate-900">
            Struk Pembayaran
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Tutup struk"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 bg-slate-50">
          <div
            id="printable-receipt"
            className="bg-white border border-slate-200 rounded-lg p-5 font-mono text-xs text-slate-900 space-y-3"
          >
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <div className="text-sm font-bold tracking-tight">{storeName || 'KasirKu Store'}</div>
              {storeAddress && <div className="text-[11px] text-slate-600 mt-0.5">{storeAddress}</div>}
            </div>

            <div className="space-y-1 text-[11px] border-b border-dashed border-slate-300 pb-3">
              <div className="flex justify-between">
                <span className="text-slate-500">No. Struk</span>
                <span className="font-medium tabular-nums">{transaksi.id_transaksi}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tanggal</span>
                <span className="tabular-nums">{formatTimestamp(transaksi.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kasir</span>
                <span>{transaksi.kasir_nama}</span>
              </div>
              {transaksi.pelanggan_nama && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Pelanggan</span>
                  <span>{transaksi.pelanggan_nama}</span>
                </div>
              )}
            </div>

            <div className="space-y-2 border-b border-dashed border-slate-300 pb-3">
              {items.map((item, idx) => (
                <div key={`${item.id_barang}-${idx}`}>
                  <div className="font-medium">{item.nama_barang}</div>
                  <div className="flex justify-between text-[11px] text-slate-600 tabular-nums">
                    <span>
                      {item.qty} x Rp {formatRupiah(item.harga_satuan)} ({formatTierLabel(item.tier_harga)})
                    </span>
                    <span className="text-slate-900 font-medium">Rp {formatRupiah(item.subtotal)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 tabular-nums">
              <div className="flex justify-between text-sm font-bold">
                <span>TOTAL</span>
                <span>Rp {formatRupiah(transaksi.total)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-600">Bayar</span>
                <span>Rp {formatRupiah(transaksi.bayar)}</span>
              </div>
              <div className="flex justify-between text-[11px] font-semibold">
                <span className="text-slate-600">Kembali</span>
                <span>Rp {formatRupiah(transaksi.kembali)}</span>
              </div>
              {transaksi.total_poin > 0 && (
                <div className="flex justify-between text-[11px] text-teal-700 pt-1">
                  <span>Poin Diperoleh</span>
                  <span>+{transaksi.total_poin} poin</span>
                </div>
              )}
            </div>

            <div className="text-center text-[11px] text-slate-500 border-t border-dashed border-slate-300 pt-3">
              Terima kasih atas kunjungan Anda
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-end gap-3 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Cetak Struk
          </button>
        </div>
      </div>
    </div>
  );
}
