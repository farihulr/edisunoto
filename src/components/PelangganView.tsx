import { useMemo, useState } from 'react';
import { CheckCircle2, Pencil, Plus, RotateCcw, Search, Trash2, Users } from 'lucide-react';
import type { Pelanggan } from '../types/pos';
import {
  ID_PATTERN,
  MAX_BARANG_ID_LEN,
  MAX_NO_HP_LEN,
  MAX_PELANGGAN_NAMA_LEN,
  sanitizeId,
} from '../lib/validation';

interface PelangganViewProps {
  pelangganList: Pelanggan[];
  loading: boolean;
  onAdd: (data: Omit<Pelanggan, 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdate: (data: Omit<Pelanggan, 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function PelangganView({
  pelangganList,
  loading,
  onAdd,
  onUpdate,
  onDelete,
}: PelangganViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [idPelanggan, setIdPelanggan] = useState('');
  const [nama, setNama] = useState('');
  const [noHp, setNoHp] = useState('');
  const [poin, setPoin] = useState('0');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pelangganList;
    return pelangganList.filter(
      (p) =>
        p.id_pelanggan.toLowerCase().includes(q) ||
        p.nama.toLowerCase().includes(q) ||
        p.no_hp.toLowerCase().includes(q)
    );
  }, [pelangganList, search]);

  const resetForm = () => {
    setSelectedId(null);
    setIdPelanggan('');
    setNama('');
    setNoHp('');
    setPoin('0');
    setMsg(null);
  };

  const selectRow = (p: Pelanggan) => {
    setSelectedId(p.id_pelanggan);
    setIdPelanggan(p.id_pelanggan);
    setNama(p.nama);
    setNoHp(p.no_hp || '');
    setPoin(String(p.poin ?? 0));
    setMsg(null);
  };

  const handleSave = async (mode: 'add' | 'update') => {
    const id = sanitizeId(selectedId || idPelanggan || `PLG-${Date.now().toString().slice(-6)}`);
    if (!id || id.length > MAX_BARANG_ID_LEN || !ID_PATTERN.test(id)) {
      setMsg({ type: 'error', text: 'ID Pelanggan tidak valid.' });
      return;
    }
    if (!nama.trim() || nama.trim().length > MAX_PELANGGAN_NAMA_LEN) {
      setMsg({ type: 'error', text: 'Nama pelanggan wajib diisi.' });
      return;
    }
    if (noHp.trim().length > MAX_NO_HP_LEN) {
      setMsg({ type: 'error', text: `Nomor HP maksimal ${MAX_NO_HP_LEN} karakter.` });
      return;
    }
    const poinNum = Number(poin) || 0;
    if (poinNum < 0) {
      setMsg({ type: 'error', text: 'Poin tidak boleh negatif.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const payload = {
        id_pelanggan: id,
        nama: nama.trim(),
        no_hp: noHp.trim(),
        poin: poinNum,
      };
      if (mode === 'add') {
        await onAdd(payload);
        setMsg({ type: 'success', text: `Pelanggan "${payload.nama}" ditambahkan.` });
        resetForm();
      } else {
        await onUpdate(payload);
        setMsg({ type: 'success', text: `Data "${payload.nama}" diperbarui.` });
      }
    } catch (e) {
      setMsg({ type: 'error', text: e instanceof Error ? e.message : 'Gagal menyimpan pelanggan.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedId) return;
    setBusy(true);
    setMsg(null);
    try {
      await onDelete(selectedId);
      setMsg({ type: 'success', text: 'Pelanggan dihapus.' });
      resetForm();
    } catch (e) {
      setMsg({ type: 'error', text: e instanceof Error ? e.message : 'Gagal menghapus pelanggan.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 p-5 gap-4 overflow-hidden">
      <section className="bg-white border border-slate-200 rounded-xl p-5 shrink-0 space-y-4">
        <div>
          <h1 className="font-display text-lg font-semibold text-slate-900">Data Pelanggan & Poin</h1>
          <p className="text-xs text-slate-500">
            Kelola member toko untuk pencatatan poin otomatis saat transaksi kasir.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
          <div className="md:col-span-2">
            <label htmlFor="plg-id" className="block text-xs font-medium text-slate-700 mb-1">
              ID Pelanggan
            </label>
            <input
              id="plg-id"
              type="text"
              disabled={Boolean(selectedId)}
              value={idPelanggan}
              onChange={(e) => setIdPelanggan(e.target.value)}
              placeholder="Otomatis / PLG01"
              className="w-full h-9 px-3 bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700"
            />
          </div>
          <div className="md:col-span-4">
            <label htmlFor="plg-nama" className="block text-xs font-medium text-slate-700 mb-1">
              Nama Lengkap
            </label>
            <input
              id="plg-nama"
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama pelanggan"
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-teal-700"
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="plg-hp" className="block text-xs font-medium text-slate-700 mb-1">
              No. HP / WhatsApp
            </label>
            <input
              id="plg-hp"
              type="text"
              value={noHp}
              onChange={(e) => setNoHp(e.target.value)}
              placeholder="08..."
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700"
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="plg-poin" className="block text-xs font-medium text-slate-700 mb-1">
              Total Poin
            </label>
            <input
              id="plg-poin"
              type="number"
              min={0}
              value={poin}
              onChange={(e) => setPoin(e.target.value)}
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700 tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau nomor HP..."
              className="w-full h-9 pl-9 pr-3 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-teal-700"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 px-4 h-9 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              disabled={busy || !selectedId}
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 px-4 h-9 bg-red-50 hover:bg-red-100 disabled:bg-slate-100 disabled:text-slate-400 text-red-700 text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus
            </button>
            <button
              type="button"
              disabled={busy || !selectedId}
              onClick={() => handleSave('update')}
              className="inline-flex items-center gap-1.5 px-4 h-9 bg-amber-50 hover:bg-amber-100 disabled:bg-slate-100 disabled:text-slate-400 text-amber-800 border border-amber-200 disabled:border-transparent text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Pencil className="w-3.5 h-3.5" />
              Ubah
            </button>
            <button
              type="button"
              disabled={busy || Boolean(selectedId)}
              onClick={() => handleSave('add')}
              className="inline-flex items-center gap-1.5 px-4 h-9 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4" />
              Tambah
            </button>
          </div>
        </div>

        {msg && (
          <div
            className={`px-3.5 py-2 rounded-lg border text-xs flex items-center gap-2 ${
              msg.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {msg.type === 'success' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
            <span>{msg.text}</span>
          </div>
        )}
      </section>

      <section className="flex-1 bg-white border border-slate-200 rounded-xl flex flex-col min-h-0 overflow-hidden">
        <div className="overflow-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr className="text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">ID Pelanggan</th>
                <th className="py-2.5 px-4">Nama</th>
                <th className="py-2.5 px-4">No. HP</th>
                <th className="py-2.5 px-4 text-right">Poin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-sm text-slate-500">
                    Memuat data pelanggan...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center">
                    <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-700">Belum ada data pelanggan</p>
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr
                    key={p.id_pelanggan}
                    onClick={() => selectRow(p)}
                    className={`cursor-pointer transition-colors ${
                      selectedId === p.id_pelanggan ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-700">{p.id_pelanggan}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{p.nama}</td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{p.no_hp || '-'}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold text-teal-700 tabular-nums">
                      {p.poin}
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
