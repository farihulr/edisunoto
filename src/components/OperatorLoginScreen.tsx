import { useState } from 'react';
import { Eye, EyeOff, KeyRound, LogOut, ShoppingCart, Store } from 'lucide-react';
import type { User } from 'firebase/auth';
import { sanitizeStoreCode } from '../lib/validation';

interface OperatorLoginScreenProps {
  googleUser: User | null;
  initialStoreCode: string;
  authError: string | null;
  onLoginOperator: (storeCode: string, username: string, password: string) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onDisconnectGoogle: () => Promise<void>;
}

export function OperatorLoginScreen({
  googleUser,
  initialStoreCode,
  authError,
  onLoginOperator,
  onSignInGoogle,
  onDisconnectGoogle,
}: OperatorLoginScreenProps) {
  const [storeCode, setStoreCode] = useState(initialStoreCode);
  const [editingStoreCode, setEditingStoreCode] = useState(!initialStoreCode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = sanitizeStoreCode(storeCode);
    if (!cleanCode) {
      setEditingStoreCode(true);
      setError('Masukkan Kode Toko terlebih dahulu.');
      return;
    }
    if (!username.trim() || !password) {
      setError('Masukkan username dan password.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onLoginOperator(cleanCode, username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-screen w-screen bg-slate-50 flex items-center justify-center p-6 overflow-y-auto">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 space-y-6 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
            <ShoppingCart className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">KasirKu POS</h1>
            <p className="text-sm text-slate-500">Masuk Akun Admin atau Kasir</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!editingStoreCode && storeCode ? (
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
              <div className="flex items-center gap-2 text-slate-600">
                <Store className="w-4 h-4 text-teal-700 shrink-0" />
                <span>
                  Kode Toko: <strong className="font-mono text-slate-900">{storeCode}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditingStoreCode(true)}
                className="text-teal-700 hover:text-teal-800 font-semibold cursor-pointer"
              >
                Ganti
              </button>
            </div>
          ) : (
            <div>
              <label htmlFor="login-store-code" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Kode Toko
              </label>
              <input
                id="login-store-code"
                type="text"
                autoComplete="organization"
                value={storeCode}
                onChange={(e) => setStoreCode(e.target.value)}
                placeholder="Contoh: farihulrouf"
                className="w-full h-11 px-4 bg-white border border-slate-300 rounded-xl font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Kode Toko terlihat di menu <strong>Pegawai & Akun</strong> (cukup diisi sekali per perangkat).
              </p>
            </div>
          )}

          <div>
            <label htmlFor="login-username" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Username
            </label>
            <input
              id="login-username"
              type="text"
              autoFocus
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukkan username"
              className="w-full h-12 px-4 bg-white border border-slate-300 rounded-xl text-base text-slate-900 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full h-12 pl-4 pr-12 bg-white border border-slate-300 rounded-xl text-base text-slate-900 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-700 absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {(error || authError) && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
              {error || authError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 inline-flex items-center justify-center gap-2 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white text-base font-semibold rounded-xl transition-colors cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            {submitting ? 'Memeriksa...' : 'Masuk'}
          </button>
        </form>

        <div className="relative flex items-center py-0.5">
          <div className="flex-1 border-t border-slate-200" />
          <span className="px-3 text-xs text-slate-400">atau</span>
          <div className="flex-1 border-t border-slate-200" />
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onSignInGoogle}
            className="w-full h-11 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Masuk sebagai Pemilik (Google)
          </button>

          {googleUser && (
            <div className="text-center">
              <p className="text-[11px] text-slate-500 mb-1">
                Akun Google terhubung: <span className="font-medium text-slate-700">{googleUser.email}</span>
              </p>
              <button
                type="button"
                onClick={onDisconnectGoogle}
                className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Putuskan akun Google dari perangkat ini
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
