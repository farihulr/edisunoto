import type { ActiveTab, OperatorRole } from '../types/pos';
import { Lock } from 'lucide-react';

interface TopNavBarProps {
  activeTab: ActiveTab;
  role: OperatorRole;
  onTabChange: (tab: ActiveTab) => void;
  onSwitchAccount: () => void;
}

const ALL_NAV_ITEMS: { id: ActiveTab; label: string; adminOnly?: boolean }[] = [
  { id: 'kasir', label: 'Kasir' },
  { id: 'barang', label: 'Barang', adminOnly: true },
  { id: 'histori', label: 'Histori' },
  { id: 'laporan', label: 'Laporan' },
  { id: 'pelanggan', label: 'Pelanggan' },
  { id: 'pegawai', label: 'Pegawai & Akun', adminOnly: true },
];

export function TopNavBar({ activeTab, role, onTabChange, onSwitchAccount }: TopNavBarProps) {
  const navItems = ALL_NAV_ITEMS.filter((item) => !item.adminOnly || role === 'admin');

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 shrink-0">
      <button
        type="button"
        onClick={() => onTabChange('kasir')}
        className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
      >
        KasirKu
      </button>

      <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Menu utama kasir">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'text-teal-700'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-teal-700 rounded-t-full" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onSwitchAccount}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5" />
          Ganti Akun
        </button>
      </div>
    </header>
  );
}
