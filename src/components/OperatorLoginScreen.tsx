import { useState } from 'react';
import { Eye, EyeOff, KeyRound, LogOut, ShoppingCart } from 'lucide-react';
import type { User } from 'firebase/auth';

interface OperatorLoginScreenProps {
  googleUser: User | null;
  operatorsCount: number;
  authError: string | null;
  onLoginOperator: (username: string, password: string) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onDisconnectGoogle: () => Promise<void>;
}

export function OperatorLoginScreen({
  googleUser,
  operatorsCount,
  authError,
  onLoginOperator,
  onSignInGoogle,
  onDisconnectGoogle,
}: OperatorLoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Masukkan username dan password.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onLoginOperator(username.trim(), password);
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
            <p className="text-sm text-slate-500">
              {googleUser ? 'Masuk Akun Operator' : 'Hubungkan Toko dengan Google'}
            </p>
          </div>
        </div>

        {!googleUser ? (
          <div className="space-y-5">
            <p className="text-sm text-slate-600 leading-relaxed">
              Masuk sebagai Pemilik Toko menggunakan akun Google untuk mengakses database
              barang, transaksi, serta membuat akun <strong>Username & Password</strong> untuk Admin dan Kasir.
            </p>

            {authError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={onSignInGoogle}
              className="w-full h-12 bg-teal-700 hover:bg-teal-800 text-white text-base font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Masuk dengan Google (Pemilik)
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="text-xs text-slate-500 border-b border-slate-100 pb-3">
              Toko terhubung: <span className="font-medium text-slate-700">{googleUser.email}</span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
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

              {operatorsCount === 0 && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
                  Belum ada akun username/password. Masuk sebagai Pemilik (Google) di bawah untuk membuat akun Admin atau Kasir.
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 inline-flex items-center justify-center gap-2 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white text-base font-semibold rounded-xl transition-colors cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                {submitting ? 'Memeriksa...' : 'Masuk Operator'}
              </button>
            </form>

            <div className="relative flex items-center py-1">
              <div className="flex-1 border-t border-slate-200" />
              <span className="px-3 text-xs text-slate-400">atau</span>
              <div className="flex-1 border-t border-slate-200" />
            </div>

            <button
              type="button"
              onClick={onSignInGoogle}
              className="w-full h-11 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Masuk sebagai Pemilik (Google)
            </button>

            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={onDisconnectGoogle}
                className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Putuskan akun Google dari perangkat ini
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
