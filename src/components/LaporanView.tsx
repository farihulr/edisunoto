import { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Printer,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import type { Operator, Pegawai, Transaksi } from '../types/pos';
import { formatRupiah, formatTimestamp } from '../lib/validation';

type PeriodPreset = 'today' | '7d' | '30d' | 'month' | 'all' | 'custom';

interface LaporanViewProps {
  transaksiList: Transaksi[];
  operatorsList: Operator[];
  pegawaiList: Pegawai[];
  storeName: string;
  loading: boolean;
  receiptOpen?: boolean;
  onPrintReceipt: (tx: Transaksi) => Promise<void>;
  onOpenKasirTab: () => void;
}

interface CashierStats {
  kasirNama: string;
  roleLabel: string;
  txCount: number;
  voidCount: number;
  totalOmzet: number;
  totalItem: number;
  totalPoin: number;
  avgBasket: number;
  sharePct: number;
  lastTxMs: number;
}

interface ChartBucket {
  key: string;
  label: string;
  fullLabel: string;
  omzet: number;
  txCount: number;
}

function toTimestampDate(ts: unknown): Date | null {
  if (!ts) return null;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    return (ts as { toDate: () => Date }).toDate();
  }
  if (ts instanceof Date) return ts;
  if (typeof ts === 'number') return new Date(ts);
  return null;
}

function toInputDateValue(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

function csvEscape(val: string | number): string {
  const str = String(val);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function LaporanView({
  transaksiList,
  operatorsList,
  pegawaiList,
  storeName,
  loading,
  receiptOpen = false,
  onPrintReceipt,
  onOpenKasirTab,
}: LaporanViewProps) {
  const [period, setPeriod] = useState<PeriodPreset>('today');
  const [customStart, setCustomStart] = useState<string>(() => toInputDateValue(new Date()));
  const [customEnd, setCustomEnd] = useState<string>(() => toInputDateValue(new Date()));
  const [selectedKasir, setSelectedKasir] = useState<string>('ALL');
  const [detailSearch, setDetailSearch] = useState<string>('');
  const [hoveredBucketKey, setHoveredBucketKey] = useState<string | null>(null);
  const [printingId, setPrintingId] = useState<string | null>(null);

  const dateBounds = useMemo(() => {
    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);

    if (period === 'today') {
      return { start: todayStart, end: todayEnd, label: 'Hari Ini' };
    }
    if (period === '7d') {
      const s = new Date(todayStart);
      s.setDate(s.getDate() - 6);
      return { start: s, end: todayEnd, label: '7 Hari Terakhir' };
    }
    if (period === '30d') {
      const s = new Date(todayStart);
      s.setDate(s.getDate() - 29);
      return { start: s, end: todayEnd, label: '30 Hari Terakhir' };
    }
    if (period === 'month') {
      const s = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      return { start: s, end: todayEnd, label: 'Bulan Ini' };
    }
    if (period === 'custom') {
      const s = customStart ? startOfDay(new Date(`${customStart}T00:00:00`)) : null;
      const e = customEnd ? endOfDay(new Date(`${customEnd}T00:00:00`)) : null;
      return {
        start: s,
        end: e,
        label:
          customStart && customEnd
            ? `${customStart} s/d ${customEnd}`
            : 'Rentang Kustom',
      };
    }
    return { start: null, end: null, label: 'Semua Waktu' };
  }, [period, customStart, customEnd]);

  const periodTransactions = useMemo(() => {
    return transaksiList.filter((tx) => {
      if (!dateBounds.start && !dateBounds.end) return true;
      const dt = toTimestampDate(tx.createdAt);
      if (!dt) return false;
      if (dateBounds.start && dt < dateBounds.start) return false;
      if (dateBounds.end && dt > dateBounds.end) return false;
      return true;
    });
  }, [transaksiList, dateBounds]);

  const roleLookup = useMemo(() => {
    const map = new Map<string, string>();
    operatorsList.forEach((op) => {
      map.set(op.nama.trim().toLowerCase(), op.role === 'admin' ? 'Admin' : 'Kasir');
    });
    pegawaiList.forEach((pg) => {
      const key = pg.nama.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, pg.jabatan || 'Kasir');
      }
    });
    return map;
  }, [operatorsList, pegawaiList]);

  // Aggregate per-user / kasir stats across periodTransactions + known operators/pegawai
  const cashierStatsList = useMemo<CashierStats[]>(() => {
    const map = new Map<string, CashierStats>();

    const ensureEntry = (rawName: string) => {
      const cleanName = rawName.trim() || 'Kasir Umum';
      const key = cleanName.toLowerCase();
      let entry = map.get(key);
      if (!entry) {
        entry = {
          kasirNama: cleanName,
          roleLabel: roleLookup.get(key) || 'Kasir',
          txCount: 0,
          voidCount: 0,
          totalOmzet: 0,
          totalItem: 0,
          totalPoin: 0,
          avgBasket: 0,
          sharePct: 0,
          lastTxMs: 0,
        };
        map.set(key, entry);
      }
      return entry;
    };

    // Seed known active operators & pegawai so users with 0 sales in this period are also visible
    operatorsList.forEach((op) => {
      if (op.aktif) ensureEntry(op.nama);
    });
    pegawaiList.forEach((pg) => {
      if (pg.aktif) ensureEntry(pg.nama);
    });

    periodTransactions.forEach((tx) => {
      const entry = ensureEntry(tx.kasir_nama);
      const dt = toTimestampDate(tx.createdAt);
      const ms = dt ? dt.getTime() : 0;
      if (tx.status === 'completed') {
        entry.txCount += 1;
        entry.totalOmzet += tx.total || 0;
        entry.totalItem += tx.jumlah_item || 0;
        entry.totalPoin += tx.total_poin || 0;
        if (ms > entry.lastTxMs) entry.lastTxMs = ms;
      } else {
        entry.voidCount += 1;
      }
    });

    const list = Array.from(map.values());
    const grandTotal = list.reduce((sum, item) => sum + item.totalOmzet, 0);

    list.forEach((item) => {
      item.avgBasket = item.txCount > 0 ? Math.round(item.totalOmzet / item.txCount) : 0;
      item.sharePct = grandTotal > 0 ? (item.totalOmzet / grandTotal) * 100 : 0;
    });

    list.sort((a, b) => {
      if (b.totalOmzet !== a.totalOmzet) return b.totalOmzet - a.totalOmzet;
      if (b.txCount !== a.txCount) return b.txCount - a.txCount;
      return a.kasirNama.localeCompare(b.kasirNama);
    });

    return list;
  }, [periodTransactions, operatorsList, pegawaiList, roleLookup]);

  const activeKasirFilterName = useMemo(() => {
    if (selectedKasir === 'ALL') return null;
    return selectedKasir;
  }, [selectedKasir]);

  const scopedTransactions = useMemo(() => {
    if (!activeKasirFilterName) return periodTransactions;
    const target = activeKasirFilterName.toLowerCase();
    return periodTransactions.filter(
      (tx) => (tx.kasir_nama || 'Kasir Umum').trim().toLowerCase() === target
    );
  }, [periodTransactions, activeKasirFilterName]);

  const summary = useMemo(() => {
    const completed = scopedTransactions.filter((t) => t.status === 'completed');
    const voided = scopedTransactions.filter((t) => t.status === 'voided');
    const omzet = completed.reduce((sum, t) => sum + (t.total || 0), 0);
    const items = completed.reduce((sum, t) => sum + (t.jumlah_item || 0), 0);
    const poin = completed.reduce((sum, t) => sum + (t.total_poin || 0), 0);
    const avgBasket = completed.length > 0 ? Math.round(omzet / completed.length) : 0;

    let memberOmzet = 0;
    let memberCount = 0;
    let umumOmzet = 0;
    let umumCount = 0;
    completed.forEach((t) => {
      if (t.pelanggan_id || t.pelanggan_nama) {
        memberOmzet += t.total || 0;
        memberCount += 1;
      } else {
        umumOmzet += t.total || 0;
        umumCount += 1;
      }
    });

    return {
      omzet,
      txCount: completed.length,
      voidCount: voided.length,
      items,
      poin,
      avgBasket,
      memberOmzet,
      memberCount,
      umumOmzet,
      umumCount,
    };
  }, [scopedTransactions]);

  const topCashier = useMemo(() => {
    const withSales = cashierStatsList.filter((c) => c.totalOmzet > 0);
    return withSales[0] || null;
  }, [cashierStatsList]);

  // Build trend chart buckets (Hourly if single day, Daily otherwise)
  const chartBuckets = useMemo<ChartBucket[]>(() => {
    const completed = scopedTransactions.filter((t) => t.status === 'completed');
    const isSingleDay =
      period === 'today' || (period === 'custom' && customStart && customStart === customEnd);

    if (isSingleDay) {
      const hourMap = new Map<number, { omzet: number; count: number }>();
      for (let h = 6; h <= 22; h += 1) {
        hourMap.set(h, { omzet: 0, count: 0 });
      }
      completed.forEach((tx) => {
        const dt = toTimestampDate(tx.createdAt);
        if (!dt) return;
        const h = dt.getHours();
        const prev = hourMap.get(h) || { omzet: 0, count: 0 };
        prev.omzet += tx.total || 0;
        prev.count += 1;
        hourMap.set(h, prev);
      });

      return Array.from(hourMap.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([hour, data]) => ({
          key: `h-${hour}`,
          label: `${String(hour).padStart(2, '0')}`,
          fullLabel: `Jam ${String(hour).padStart(2, '0')}:00 – ${String(hour).padStart(2, '0')}:59`,
          omzet: data.omzet,
          txCount: data.count,
        }));
    }

    // Daily buckets
    const dayMap = new Map<string, { date: Date; omzet: number; count: number }>();

    if (period === '7d' || period === '30d') {
      const days = period === '7d' ? 7 : 30;
      const today = startOfDay(new Date());
      for (let i = days - 1; i >= 0; i -= 1) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const key = toInputDateValue(d);
        dayMap.set(key, { date: d, omzet: 0, count: 0 });
      }
    }

    completed.forEach((tx) => {
      const dt = toTimestampDate(tx.createdAt);
      if (!dt) return;
      const key = toInputDateValue(dt);
      const prev = dayMap.get(key) || { date: startOfDay(dt), omzet: 0, count: 0 };
      prev.omzet += tx.total || 0;
      prev.count += 1;
      dayMap.set(key, prev);
    });

    const entries = Array.from(dayMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    const sliced = entries.slice(-14); // keep readable up to 14 bars

    return sliced.map(([key, data]) => ({
      key,
      label: new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(data.date),
      fullLabel: new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(data.date),
      omzet: data.omzet,
      txCount: data.count,
    }));
  }, [scopedTransactions, period, customStart, customEnd]);

  const maxChartOmzet = useMemo(() => {
    const m = Math.max(...chartBuckets.map((b) => b.omzet), 0);
    return m > 0 ? m : 1;
  }, [chartBuckets]);

  const hoveredBucket = useMemo(
    () => chartBuckets.find((b) => b.key === hoveredBucketKey) || null,
    [chartBuckets, hoveredBucketKey]
  );

  const filteredDetailTx = useMemo(() => {
    const q = detailSearch.trim().toLowerCase();
    if (!q) return scopedTransactions;
    return scopedTransactions.filter(
      (tx) =>
        tx.id_transaksi.toLowerCase().includes(q) ||
        tx.kasir_nama.toLowerCase().includes(q) ||
        (tx.pelanggan_nama || '').toLowerCase().includes(q)
    );
  }, [scopedTransactions, detailSearch]);

  const handleExportCsv = () => {
    const lines: string[] = [];
    lines.push(['LAPORAN PENJUALAN KASIRKU', storeName || 'KasirKu Mart'].map(csvEscape).join(','));
    lines.push(['Periode', dateBounds.label].map(csvEscape).join(','));
    lines.push(
      ['Filter User/Kasir', activeKasirFilterName || 'Semua User'].map(csvEscape).join(',')
    );
    lines.push('');
    lines.push(
      ['RINGKASAN PER USER / KASIR', 'Jabatan', 'Transaksi Sukses', 'Void', 'Item Terjual', 'Total Omzet (Rp)', 'Rata-rata Struk (Rp)', 'Kontribusi (%)']
        .map(csvEscape)
        .join(',')
    );
    cashierStatsList.forEach((c) => {
      lines.push(
        [
          c.kasirNama,
          c.roleLabel,
          c.txCount,
          c.voidCount,
          c.totalItem,
          c.totalOmzet,
          c.avgBasket,
          c.sharePct.toFixed(1),
        ]
          .map(csvEscape)
          .join(',')
      );
    });
    lines.push('');
    lines.push(
      ['DETAIL TRANSAKSI', 'Waktu', 'User / Kasir', 'Pelanggan', 'Jumlah Item', 'Total (Rp)', 'Status']
        .map(csvEscape)
        .join(',')
    );
    filteredDetailTx.forEach((tx) => {
      lines.push(
        [
          tx.id_transaksi,
          formatTimestamp(tx.createdAt),
          tx.kasir_nama,
          tx.pelanggan_nama || 'Umum',
          tx.jumlah_item,
          tx.total,
          tx.status === 'completed' ? 'Selesai' : 'Dibatalkan',
        ]
          .map(csvEscape)
          .join(',')
      );
    });

    const csvContent = `\uFEFF${lines.join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-kasir-${toInputDateValue(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrintTx = async (tx: Transaksi) => {
    setPrintingId(tx.id_transaksi);
    try {
      await onPrintReceipt(tx);
    } finally {
      setPrintingId(null);
    }
  };

  const maxCashierOmzet = useMemo(() => {
    const m = Math.max(...cashierStatsList.map((c) => c.totalOmzet), 0);
    return m > 0 ? m : 1;
  }, [cashierStatsList]);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 overflow-y-auto">
      <div id={receiptOpen ? undefined : 'printable-report'} className="p-5 max-w-[1440px] w-full mx-auto space-y-5">
        {/* Top Control & Period Bar */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'today', label: 'Hari Ini' },
                  { id: '7d', label: '7 Hari' },
                  { id: '30d', label: '30 Hari' },
                  { id: 'month', label: 'Bulan Ini' },
                  { id: 'all', label: 'Semua' },
                  { id: 'custom', label: 'Tanggal' },
                ] as { id: PeriodPreset; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPeriod(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    period === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {period === 'custom' && (
              <div className="flex items-center gap-2 text-xs">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="h-8 px-2.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-teal-700"
                  aria-label="Tanggal mulai"
                />
                <span className="text-slate-400">s/d</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="h-8 px-2.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-teal-700"
                  aria-label="Tanggal selesai"
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <label htmlFor="laporan-kasir-filter" className="text-xs text-slate-500 whitespace-nowrap">
                Filter User:
              </label>
              <select
                id="laporan-kasir-filter"
                value={selectedKasir}
                onChange={(e) => setSelectedKasir(e.target.value)}
                className="h-8 px-2.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-700"
              >
                <option value="ALL">Semua User ({cashierStatsList.length})</option>
                {cashierStatsList.map((c) => (
                  <option key={c.kasirNama} value={c.kasirNama}>
                    {c.kasirNama} — Rp {formatRupiah(c.totalOmzet)}
                  </option>
                ))}
              </select>
              {selectedKasir !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setSelectedKasir('ALL')}
                  className="inline-flex items-center gap-1 px-2.5 h-8 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 print:hidden">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 h-9 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Laporan
            </button>
          </div>
        </section>

        {/* Summary KPI Strip */}
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-100">
            <div>
              <h1 className="font-display text-lg font-semibold text-slate-900">
                Dashboard Laporan Penjualan
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {storeName || 'KasirKu Mart'} · Periode {dateBounds.label} ·{' '}
                {activeKasirFilterName ? `Kasir: ${activeKasirFilterName}` : 'Semua User'}
              </p>
            </div>
            {topCashier && selectedKasir === 'ALL' && (
              <div className="text-right">
                <div className="text-xs text-slate-500">Kontribusi Tertinggi</div>
                <div className="text-sm font-semibold text-teal-700 tabular-nums">
                  {topCashier.kasirNama} · Rp {formatRupiah(topCashier.totalOmzet)} ({topCashier.sharePct.toFixed(0)}%)
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:divide-x divide-slate-200">
            <div>
              <div className="text-xs text-slate-500">Total Pendapatan Bersih</div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                Rp {formatRupiah(summary.omzet)}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {summary.voidCount > 0
                  ? `${summary.voidCount} transaksi dibatalkan (void)`
                  : 'Semua transaksi selesai'}
              </div>
            </div>

            <div className="lg:pl-6">
              <div className="text-xs text-slate-500">Jumlah Transaksi</div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {formatRupiah(summary.txCount)}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {summary.memberCount} member · {summary.umumCount} umum
              </div>
            </div>

            <div className="lg:pl-6">
              <div className="text-xs text-slate-500">Rata-rata Per Struk</div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                Rp {formatRupiah(summary.avgBasket)}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                Nilai belanja rata-rata
              </div>
            </div>

            <div className="lg:pl-6">
              <div className="text-xs text-slate-500">Total Item Terjual</div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {formatRupiah(summary.items)}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                +{formatRupiah(summary.poin)} poin diberikan
              </div>
            </div>
          </div>
        </section>

        {/* Main Analytical Split: Per-User Breakdown + Trend Chart */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left: Performa Per User / Kasir */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Pendapatan Per User / Kasir
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Klik nama user untuk menyaring rincian transaksi di bawah
                </p>
              </div>
              <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                {cashierStatsList.length} user terdaftar
              </span>
            </div>

            {loading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 bg-slate-100 rounded-lg" />
                ))}
              </div>
            ) : cashierStatsList.length === 0 ? (
              <div className="p-10 text-center flex-1 flex flex-col items-center justify-center">
                <Users className="w-8 h-8 text-slate-300 mb-2" />
                <p className="text-sm font-medium text-slate-700">
                  Belum ada data transaksi user pada periode ini
                </p>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Transaksi yang selesai di menu Kasir akan otomatis dihitung per user di sini.
                </p>
                <button
                  type="button"
                  onClick={onOpenKasirTab}
                  className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
                >
                  Buka Menu Kasir
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto flex-1 flex flex-col justify-between">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr className="text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4 w-10">#</th>
                      <th className="py-2.5 px-4">Nama User / Kasir</th>
                      <th className="py-2.5 px-3 text-right">Struk</th>
                      <th className="py-2.5 px-3 text-right">Item</th>
                      <th className="py-2.5 px-4 text-right">Rata-rata</th>
                      <th className="py-2.5 px-4 text-right">Total Menghasilkan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {cashierStatsList.map((row, idx) => {
                      const isSelected =
                        activeKasirFilterName?.toLowerCase() === row.kasirNama.toLowerCase();
                      const barWidth = Math.max(
                        row.totalOmzet > 0 ? 4 : 0,
                        Math.round((row.totalOmzet / maxCashierOmzet) * 100)
                      );

                      return (
                        <tr
                          key={row.kasirNama}
                          onClick={() =>
                            setSelectedKasir((prev) =>
                              prev.toLowerCase() === row.kasirNama.toLowerCase()
                                ? 'ALL'
                                : row.kasirNama
                            )
                          }
                          className={`transition-colors cursor-pointer ${
                            isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3 px-4 font-mono text-xs text-slate-400 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </td>
                          <td className="py-3 px-4 min-w-[200px]">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="font-semibold text-slate-900">
                                {row.kasirNama}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {row.roleLabel} · {row.sharePct.toFixed(1)}%
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  idx === 0 && row.totalOmzet > 0
                                    ? 'bg-teal-700'
                                    : 'bg-slate-500'
                                }`}
                                style={{ width: `${barWidth}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                            {row.txCount}
                            {row.voidCount > 0 && (
                              <div className="text-[11px] text-red-600">
                                {row.voidCount} void
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                            {row.totalItem}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                            Rp {formatRupiah(row.avgBasket)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            Rp {formatRupiah(row.totalOmzet)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-slate-50 border-t border-slate-200 text-xs font-semibold text-slate-800">
                    <tr>
                      <td className="py-2.5 px-4" colSpan={2}>
                        Total Semua User ({cashierStatsList.length})
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {cashierStatsList.reduce((s, r) => s + r.txCount, 0)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {cashierStatsList.reduce((s, r) => s + r.totalItem, 0)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-500">—</td>
                      <td className="py-2.5 px-4 text-right font-mono text-teal-800 tabular-nums whitespace-nowrap">
                        Rp {formatRupiah(cashierStatsList.reduce((s, r) => s + r.totalOmzet, 0))}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          {/* Right: Grafik Tren Penjualan + Segmentasi Pelanggan */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    {period === 'today' ||
                    (period === 'custom' && customStart && customStart === customEnd)
                      ? 'Grafik Penjualan Per Jam'
                      : 'Tren Penjualan Harian'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {hoveredBucket
                      ? `${hoveredBucket.fullLabel}: Rp ${formatRupiah(hoveredBucket.omzet)} (${hoveredBucket.txCount} struk)`
                      : 'Arahkan kursor ke batang grafik untuk melihat nominal'}
                  </p>
                </div>
                <BarChart3 className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
              </div>

              {/* Clean Responsive Bar Visualization */}
              <div className="mt-5 h-48 flex items-end gap-1.5 border-b border-slate-200 pb-2">
                {chartBuckets.map((bucket) => {
                  const pct =
                    bucket.omzet > 0
                      ? Math.max(8, Math.round((bucket.omzet / maxChartOmzet) * 100))
                      : 2;
                  const isHovered = hoveredBucketKey === bucket.key;
                  return (
                    <div
                      key={bucket.key}
                      onMouseEnter={() => setHoveredBucketKey(bucket.key)}
                      onMouseLeave={() => setHoveredBucketKey(null)}
                      className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer"
                      title={`${bucket.fullLabel} — Rp ${formatRupiah(bucket.omzet)} (${bucket.txCount} transaksi)`}
                    >
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className={`w-full rounded-t transition-colors ${
                            bucket.omzet === 0
                              ? 'bg-slate-100'
                              : isHovered
                              ? 'bg-teal-600'
                              : 'bg-teal-700'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 tabular-nums truncate max-w-full">
                        {bucket.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Segmentasi Pelanggan (Member vs Umum) */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>Segmentasi Pembeli</span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {summary.txCount} struk selesai
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-slate-700 font-medium">
                      Pelanggan Member ({summary.memberCount} struk)
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      Rp {formatRupiah(summary.memberOmzet)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-700 rounded-full"
                      style={{
                        width: `${
                          summary.omzet > 0
                            ? Math.round((summary.memberOmzet / summary.omzet) * 100)
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-slate-700 font-medium">
                      Pelanggan Umum ({summary.umumCount} struk)
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      Rp {formatRupiah(summary.umumOmzet)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-slate-500 rounded-full"
                      style={{
                        width: `${
                          summary.omzet > 0
                            ? Math.round((summary.umumOmzet / summary.omzet) * 100)
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Bottom Section: Detail Transaksi Filtered */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Rincian Transaksi {activeKasirFilterName ? `— ${activeKasirFilterName}` : ''}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Menampilkan {filteredDetailTx.length} transaksi pada periode {dateBounds.label}
              </p>
            </div>

            <div className="relative w-full sm:w-72 print:hidden">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={detailSearch}
                onChange={(e) => setDetailSearch(e.target.value)}
                placeholder="Cari no. struk, kasir, pelanggan..."
                className="w-full h-9 pl-9 pr-3 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-teal-700"
              />
            </div>
          </div>

          <div className="overflow-x-auto max-h-[380px]">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                <tr className="text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">No. Struk</th>
                  <th className="py-2.5 px-4">Waktu</th>
                  <th className="py-2.5 px-4">User / Kasir</th>
                  <th className="py-2.5 px-4">Pelanggan</th>
                  <th className="py-2.5 px-3 text-right">Item</th>
                  <th className="py-2.5 px-4 text-right">Total</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right print:hidden">Struk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-slate-500">
                      Memuat rincian transaksi...
                    </td>
                  </tr>
                ) : filteredDetailTx.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-slate-500">
                      Tidak ada transaksi pada filter ini.
                    </td>
                  </tr>
                ) : (
                  filteredDetailTx.map((tx) => (
                    <tr key={tx.id_transaksi} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono text-xs font-medium text-slate-800 tabular-nums">
                        {tx.id_transaksi}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatTimestamp(tx.createdAt)}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-800">{tx.kasir_nama}</td>
                      <td className="py-2.5 px-4 text-slate-600">{tx.pelanggan_nama || 'Umum'}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                        {tx.jumlah_item}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        Rp {formatRupiah(tx.total)}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium">
                        <span
                          className={
                            tx.status === 'completed' ? 'text-emerald-700' : 'text-red-600'
                          }
                        >
                          {tx.status === 'completed' ? 'Selesai' : 'Dibatalkan'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right print:hidden">
                        <button
                          type="button"
                          disabled={printingId === tx.id_transaksi}
                          onClick={() => handlePrintTx(tx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition-colors cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Cetak
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
