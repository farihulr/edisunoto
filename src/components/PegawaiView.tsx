import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Store,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type { Operator, OperatorRole, Pegawai, StoreProfile } from '../types/pos';
import {
  ID_PATTERN,
  MAX_BARANG_ID_LEN,
  MAX_JABATAN_LEN,
  MAX_KASIR_NAMA_LEN,
  MAX_PASSWORD_LEN,
  MAX_STORE_ADDRESS_LEN,
  MAX_STORE_NAME_LEN,
  MAX_USERNAME_LEN,
  MIN_PASSWORD_LEN,
  MIN_USERNAME_LEN,
  OPERATOR_USERNAME_PATTERN,
  sanitizeId,
  sanitizeUsername,
} from '../lib/validation';

interface PegawaiViewProps {
  pegawaiList: Pegawai[];
  operatorsList: Operator[];
  activeCashier: string;
  storeProfile: StoreProfile | null;
  storeCode: string;
  isGoogleOwner: boolean;
  onSelectActiveCashier: (nama: string) => void;
  onAddPegawai: (data: Omit<Pegawai, 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeletePegawai: (id: string) => Promise<void>;
  onSaveStoreProfile: (data: { store_name: string; store_address: string }) => Promise<void>;
  onCreateOperator: (data: {
    username: string;
    nama: string;
    password: string;
    role: OperatorRole;
    aktif: boolean;
  }) => Promise<void>;
  onUpdateOperator: (data: {
    username: string;
    nama: string;
    password?: string;
    role: OperatorRole;
    aktif: boolean;
    existingPasswordHash: string;
    existingAuthUid?: string;
    existingInternalEmail?: string;
  }) => Promise<void>;
  onDeleteOperator: (username: string, authUid?: string) => Promise<void>;
}

export function PegawaiView({
  pegawaiList,
  operatorsList,
  activeCashier,
  storeProfile,
  storeCode,
  isGoogleOwner,
  onSelectActiveCashier,
  onAddPegawai,
  onDeletePegawai,
  onSaveStoreProfile,
  onCreateOperator,
  onUpdateOperator,
  onDeleteOperator,
}: PegawaiViewProps) {
  // Operator Account Form State
  const [selectedUsername, setSelectedUsername] = useState<string | null>(null);
  const [opUsername, setOpUsername] = useState('');
  const [opNama, setOpNama] = useState('');
  const [opPassword, setOpPassword] = useState('');
  const [showOpPassword, setShowOpPassword] = useState(false);
  const [opRole, setOpRole] = useState<OperatorRole>('kasir');
  const [opAktif, setOpAktif] = useState(true);

  // Pegawai & Store Profile Form State
  const [idPegawai, setIdPegawai] = useState('');
  const [nama, setNama] = useState('');
  const [jabatan, setJabatan] = useState('Kasir');
  const [storeName, setStoreName] = useState(storeProfile?.store_name || 'KasirKu Mart');
  const [storeAddress, setStoreAddress] = useState(storeProfile?.store_address || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    if (storeProfile) {
      setStoreName(storeProfile.store_name);
      setStoreAddress(storeProfile.store_address || '');
    }
  }, [storeProfile]);

  const resetOperatorForm = () => {
    setSelectedUsername(null);
    setOpUsername('');
    setOpNama('');
    setOpPassword('');
    setOpRole('kasir');
    setOpAktif(true);
  };

  const selectOperatorRow = (op: Operator) => {
    setSelectedUsername(op.username);
    setOpUsername(op.username);
    setOpNama(op.nama);
    setOpPassword('');
    setOpRole(op.role);
    setOpAktif(op.aktif);
    setMsg(null);
  };

  const handleSaveOperator = async (mode: 'create' | 'update') => {
    const cleanUser = sanitizeUsername(selectedUsername || opUsername);
    if (
      cleanUser.length < MIN_USERNAME_LEN ||
      cleanUser.length > MAX_USERNAME_LEN ||
      !OPERATOR_USERNAME_PATTERN.test(cleanUser)
    ) {
      setMsg({
        type: 'error',
        text: `Username harus ${MIN_USERNAME_LEN}–${MAX_USERNAME_LEN} karakter (huruf, angka, ., _, -).`,
      });
      return;
    }
    if (!opNama.trim() || opNama.trim().length > MAX_KASIR_NAMA_LEN) {
      setMsg({ type: 'error', text: 'Nama tampilan operator wajib diisi.' });
      return;
    }

    if (mode === 'create') {
      if (opPassword.length < MIN_PASSWORD_LEN || opPassword.length > MAX_PASSWORD_LEN) {
        setMsg({
          type: 'error',
          text: `Password minimal ${MIN_PASSWORD_LEN} karakter.`,
        });
        return;
      }
      if (operatorsList.some((o) => o.username === cleanUser)) {
        setMsg({
          type: 'error',
          text: `Username "${cleanUser}" sudah digunakan.`,
        });
        return;
      }
    } else if (opPassword.length > 0 && (opPassword.length < MIN_PASSWORD_LEN || opPassword.length > MAX_PASSWORD_LEN)) {
      setMsg({
        type: 'error',
        text: `Password baru minimal ${MIN_PASSWORD_LEN} karakter.`,
      });
      return;
    }

    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'create') {
        await onCreateOperator({
          username: cleanUser,
          nama: opNama.trim(),
          password: opPassword,
          role: opRole,
          aktif: opAktif,
        });
        setMsg({
          type: 'success',
          text: `Akun "${cleanUser}" (${opRole === 'admin' ? 'Admin' : 'Kasir'}) berhasil dibuat.`,
        });
        resetOperatorForm();
      } else {
        const existing = operatorsList.find((o) => o.username === cleanUser);
        if (!existing) {
          setMsg({ type: 'error', text: 'Akun operator tidak ditemukan.' });
          return;
        }
        await onUpdateOperator({
          username: cleanUser,
          nama: opNama.trim(),
          password: opPassword.length > 0 ? opPassword : undefined,
          role: opRole,
          aktif: opAktif,
          existingPasswordHash: existing.passwordHash,
          existingAuthUid: existing.authUid,
          existingInternalEmail: existing.internalEmail,
        });
        setMsg({
          type: 'success',
          text: `Akun "${cleanUser}" berhasil diperbarui.`,
        });
        resetOperatorForm();
      }
    } catch (err) {
      setMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan akun operator.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveOperator = async (op: Operator) => {
    setBusy(true);
    setMsg(null);
    try {
      await onDeleteOperator(op.username, op.authUid);
      if (selectedUsername === op.username) resetOperatorForm();
      setMsg({ type: 'success', text: `Akun "${op.username}" dihapus.` });
    } catch (err) {
      setMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghapus akun.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAddPegawai = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = sanitizeId(idPegawai || `PGW-${Date.now().toString().slice(-5)}`);
    if (!id || id.length > MAX_BARANG_ID_LEN || !ID_PATTERN.test(id)) {
      setMsg({ type: 'error', text: 'ID Pegawai tidak valid.' });
      return;
    }
    if (!nama.trim() || nama.trim().length > MAX_KASIR_NAMA_LEN) {
      setMsg({ type: 'error', text: 'Nama pegawai wajib diisi.' });
      return;
    }
    if (!jabatan.trim() || jabatan.trim().length > MAX_JABATAN_LEN) {
      setMsg({ type: 'error', text: 'Jabatan wajib diisi.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await onAddPegawai({
        id_pegawai: id,
        nama: nama.trim(),
        jabatan: jabatan.trim(),
        aktif: true,
      });
      setIdPegawai('');
      setNama('');
      setJabatan('Kasir');
      setMsg({ type: 'success', text: `Pegawai "${nama.trim()}" ditambahkan.` });
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menambah pegawai.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeName.trim() || storeName.trim().length > MAX_STORE_NAME_LEN) {
      setMsg({ type: 'error', text: 'Nama toko wajib diisi.' });
      return;
    }
    if (storeAddress.trim().length > MAX_STORE_ADDRESS_LEN) {
      setMsg({ type: 'error', text: 'Alamat toko maksimal 200 karakter.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await onSaveStoreProfile({
        store_name: storeName.trim(),
        store_address: storeAddress.trim(),
      });
      setMsg({ type: 'success', text: 'Profil toko berhasil disimpan untuk cetak struk.' });
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menyimpan profil toko.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 p-5 gap-4 overflow-y-auto">
      {msg && (
        <div
          className={`px-4 py-2.5 rounded-lg border text-xs flex items-center gap-2 shrink-0 ${
            msg.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {msg.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Manajemen Akun Login (Username & Password — Admin / Kasir) */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-teal-700" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Akun Login Operator (Username & Password)
              </h2>
              <p className="text-xs text-slate-500">
                {isGoogleOwner
                  ? 'Buat username & password (min. 6 karakter) agar Admin & Kasir bisa login langsung tanpa Google.'
                  : 'Kelola username, password, dan hak akses Admin atau Kasir.'}
              </p>
            </div>
          </div>

          {storeCode && (
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs">
              <span className="text-slate-500">Kode Toko:</span>
              <span className="font-mono font-semibold text-slate-900">{storeCode}</span>
              <button
                type="button"
                onClick={async () => {
                  const link = `${window.location.origin}/?toko=${encodeURIComponent(storeCode)}`;
                  try {
                    await navigator.clipboard.writeText(link);
                    setMsg({ type: 'success', text: `Link login langsung disalin: ${link}` });
                  } catch {
                    setMsg({ type: 'success', text: `Gunakan Kode Toko "${storeCode}" atau buka ${link}` });
                  }
                }}
                className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-800 font-semibold ml-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Salin Link Login
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
          <div className="md:col-span-3">
            <label htmlFor="op-username" className="block text-xs font-medium text-slate-700 mb-1">
              Username
            </label>
            <input
              id="op-username"
              type="text"
              disabled={Boolean(selectedUsername)}
              value={opUsername}
              onChange={(e) => setOpUsername(e.target.value)}
              placeholder="contoh: yuli"
              className="w-full h-9 px-3 bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="op-nama" className="block text-xs font-medium text-slate-700 mb-1">
              Nama Tampilan
            </label>
            <input
              id="op-nama"
              type="text"
              value={opNama}
              onChange={(e) => setOpNama(e.target.value)}
              placeholder="Yuli"
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="op-password" className="block text-xs font-medium text-slate-700 mb-1">
              {selectedUsername ? 'Password Baru (Opsional)' : 'Password'}
            </label>
            <div className="relative">
              <input
                id="op-password"
                type={showOpPassword ? 'text' : 'password'}
                value={opPassword}
                onChange={(e) => setOpPassword(e.target.value)}
                placeholder={selectedUsername ? 'Kosongkan jika tetap' : 'Min. 6 karakter'}
                className="w-full h-9 pl-3 pr-9 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-teal-700"
              />
              <button
                type="button"
                onClick={() => setShowOpPassword((v) => !v)}
                className="p-1 text-slate-400 hover:text-slate-700 absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                aria-label="Tampilkan password"
              >
                {showOpPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="md:col-span-3">
            <span className="block text-xs font-medium text-slate-700 mb-1">Role / Hak Akses</span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg h-9">
              <button
                type="button"
                onClick={() => setOpRole('kasir')}
                className={`text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  opRole === 'kasir'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kasir
              </button>
              <button
                type="button"
                onClick={() => setOpRole('admin')}
                className={`text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  opRole === 'admin'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Admin
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={opAktif}
              onChange={(e) => setOpAktif(e.target.checked)}
              className="w-4 h-4 accent-teal-700 rounded cursor-pointer"
            />
            Akun Aktif (diizinkan login)
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetOperatorForm}
              className="inline-flex items-center gap-1.5 px-4 h-9 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              disabled={busy || !selectedUsername}
              onClick={() => handleSaveOperator('update')}
              className="inline-flex items-center gap-1.5 px-4 h-9 bg-amber-50 hover:bg-amber-100 disabled:bg-slate-100 disabled:text-slate-400 text-amber-800 border border-amber-200 disabled:border-transparent text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Pencil className="w-3.5 h-3.5" />
              Ubah Akun
            </button>
            <button
              type="button"
              disabled={busy || Boolean(selectedUsername)}
              onClick={() => handleSaveOperator('create')}
              className="inline-flex items-center gap-1.5 px-4 h-9 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4" />
              Buat Akun
            </button>
          </div>
        </div>

        {/* Operators Table */}
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Username</th>
                <th className="py-2.5 px-4">Nama</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {operatorsList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                    Belum ada akun username/password. Buat akun di atas untuk kasir atau admin toko.
                  </td>
                </tr>
              ) : (
                operatorsList.map((op) => (
                  <tr
                    key={op.username}
                    onClick={() => selectOperatorRow(op)}
                    className={`cursor-pointer transition-colors ${
                      selectedUsername === op.username ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-mono text-xs font-medium text-slate-800">
                      {op.username}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{op.nama}</td>
                    <td className="py-2.5 px-4 text-xs font-semibold">
                      <span className={op.role === 'admin' ? 'text-teal-700' : 'text-slate-700'}>
                        {op.role === 'admin' ? 'Admin' : 'Kasir'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-xs">
                      <span className={op.aktif ? 'text-emerald-700 font-medium' : 'text-red-600 font-medium'}>
                        {op.aktif ? 'Aktif' : 'Nonaktif'}
                      </span>
                      {!op.authUid && (
                        <span className="ml-1.5 text-[11px] text-amber-700">
                          (Isi ulang password agar bisa login tanpa Google)
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleRemoveOperator(op)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                        aria-label={`Hapus akun ${op.username}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Store Profile Form */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-teal-700" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Identitas Toko (Header Struk)
            </h2>
          </div>
          <form onSubmit={handleSaveStore} className="space-y-3">
            <div>
              <label htmlFor="store-name" className="block text-xs font-medium text-slate-700 mb-1">
                Nama Toko
              </label>
              <input
                id="store-name"
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label htmlFor="store-addr" className="block text-xs font-medium text-slate-700 mb-1">
                Alamat / Telepon
              </label>
              <input
                id="store-addr"
                type="text"
                value={storeAddress}
                onChange={(e) => setStoreAddress(e.target.value)}
                placeholder="Jl. Merdeka No. 10 · Telp 0812..."
                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-4 h-9 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              Simpan Identitas Toko
            </button>
          </form>
        </section>

        {/* Add Pegawai Form */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-teal-700" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Shift Kasir Cepat ({activeCashier})
            </h2>
          </div>
          <form onSubmit={handleAddPegawai} className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="pgw-id" className="block text-xs font-medium text-slate-700 mb-1">
                  ID Pegawai
                </label>
                <input
                  id="pgw-id"
                  type="text"
                  value={idPegawai}
                  onChange={(e) => setIdPegawai(e.target.value)}
                  placeholder="PGW01"
                  className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label htmlFor="pgw-nama" className="block text-xs font-medium text-slate-700 mb-1">
                  Nama
                </label>
                <input
                  id="pgw-nama"
                  type="text"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Yuli"
                  className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label htmlFor="pgw-jabatan" className="block text-xs font-medium text-slate-700 mb-1">
                  Jabatan
                </label>
                <input
                  id="pgw-jabatan"
                  type="text"
                  value={jabatan}
                  onChange={(e) => setJabatan(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 h-9 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Pegawai
              </button>
              <button
                type="button"
                onClick={() => {
                  setIdPegawai('');
                  setNama('');
                  setJabatan('Kasir');
                }}
                className="inline-flex items-center gap-1.5 px-4 h-9 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </form>

          {pegawaiList.length > 0 && (
            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
              {pegawaiList.map((pgw) => (
                <div
                  key={pgw.id_pegawai}
                  className="inline-flex items-center gap-1.5 border border-slate-200 rounded-lg px-2.5 py-1 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onSelectActiveCashier(pgw.nama)}
                    className={`font-medium cursor-pointer ${
                      activeCashier === pgw.nama ? 'text-teal-700 font-semibold' : 'text-slate-700'
                    }`}
                  >
                    {pgw.nama}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePegawai(pgw.id_pegawai)}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                    aria-label={`Hapus ${pgw.nama}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
