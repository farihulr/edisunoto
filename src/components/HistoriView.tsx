import { useMemo, useState } from 'react';
import { Ban, Printer, Receipt, Search } from 'lucide-react';
import type { Transaksi } from '../types/pos';
import { formatRupiah, formatTimestamp } from '../lib/validation';

interface HistoriViewProps {
  transaksiList: Transaksi[];
  loading: boolean;
  canVoid: boolean;
  onPrintReceipt: (tx: Transaksi) => Promise<void>;
  onVoidTransaksi: (txId: string) => Promise<void>;
}

export function HistoriView({
  transaksiList,
  loading,
  canVoid,
  onPrintReceipt,
  onVoidTransaksi,
}: HistoriViewProps) {
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return transaksiList;
    return transaksiList.filter(
      (t) =>
        t.id_transaksi.toLowerCase().includes(q) ||
        t.kasir_nama.toLowerCase().includes(q) ||
        (t.pelanggan_nama || '').toLowerCase().includes(q)
    );
  }, [transaksiList, search]);

  const metrics = useMemo(() => {
    const valid = transaksiList.filter((t) => t.status === 'completed');
    const omzet = valid.reduce((sum, t) => sum + t.total, 0);
    const totalItem = valid.reduce((sum, t) => sum + t.jumlah_item, 0);
    return {
      count: valid.length,
      omzet,
      totalItem,
    };
  }, [transaksiList]);

  const handlePrint = async (tx: Transaksi) => {
    setBusyId(tx.id_transaksi);
    try {
      await onPrintReceipt(tx);
    } finally {
      setBusyId(null);
    }
  };

  const handleVoid = async (txId: string) => {
    setBusyId(txId);
    try {
      await onVoidTransaksi(txId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 p-5 gap-4 overflow-hidden">
      {/* Summary Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 shrink-0 flex flex-wrap items-center justify-between gap-6">
        <div className="grid grid-cols-3 gap-8 divide-x divide-slate-200">
          <div>
            <div className="text-xs text-slate-500">Total Omzet</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              Rp {formatRupiah(metrics.omzet)}
            </div>
          </div>
          <div className="pl-8">
            <div className="text-xs text-slate-500">Transaksi Sukses</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {metrics.count}
            </div>
          </div>
          <div className="pl-8">
            <div className="text-xs text-slate-500">Item Terjual</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {metrics.totalItem}
            </div>
          </div>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor struk, kasir, pelanggan..."
            className="w-full h-9 pl-9 pr-3 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-teal-700"
          />
        </div>
      </section>

      {/* History Table */}
      <section className="flex-1 bg-white border border-slate-200 rounded-xl flex flex-col min-h-0 overflow-hidden">
        <div className="overflow-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr className="text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">No. Struk</th>
                <th className="py-2.5 px-4">Waktu</th>
                <th className="py-2.5 px-4">Kasir</th>
                <th className="py-2.5 px-4">Pelanggan</th>
                <th className="py-2.5 px-3 text-right">Item</th>
                <th className="py-2.5 px-4 text-right">Total</th>
                <th className="py-2.5 px-4 text-right">Bayar</th>
                <th className="py-2.5 px-4 text-right">Kembali</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-sm text-slate-500">
                    Memuat histori transaksi...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center">
                    <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-700">
                      Belum ada histori transaksi
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => (
                  <tr key={tx.id_transaksi} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-xs font-medium text-slate-800 tabular-nums">
                      {tx.id_transaksi}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 tabular-nums">
                      {formatTimestamp(tx.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 text-slate-800">{tx.kasir_nama}</td>
                    <td className="py-2.5 px-4 text-slate-600">{tx.pelanggan_nama || 'Umum'}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                      {tx.jumlah_item}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      Rp {formatRupiah(tx.total)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                      Rp {formatRupiah(tx.bayar)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                      Rp {formatRupiah(tx.kembali)}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium">
                      <span className={tx.status === 'completed' ? 'text-emerald-700' : 'text-red-600'}>
                        {tx.status === 'completed' ? 'Selesai' : 'Dibatalkan'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === tx.id_transaksi}
                          onClick={() => handlePrint(tx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition-colors cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Struk
                        </button>
                        {canVoid && tx.status === 'completed' && (
                          <button
                            type="button"
                            disabled={busyId === tx.id_transaksi}
                            onClick={() => handleVoid(tx.id_transaksi)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-red-50 hover:bg-red-100 text-red-700 rounded-md transition-colors cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            Void
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
