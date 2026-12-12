import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { Barang } from '../types/pos';
import { formatRupiah } from '../lib/validation';

interface BarangSearchModalProps {
  open: boolean;
  barangList: Barang[];
  onSelect: (barang: Barang) => void;
  onClose: () => void;
}

export function BarangSearchModal({
  open,
  barangList,
  onSelect,
  onClose,
}: BarangSearchModalProps) {
  const [queryText, setQueryText] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const rowRefs = useRef<(HTMLTableRowElement | null)[]>([]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return barangList.slice(0, 60);
    return barangList
      .filter(
        (b) =>
          b.nama_barang.toLowerCase().includes(q) ||
          b.id_barang.toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [barangList, queryText]);

  useEffect(() => {
    if (!open) return;
    setQueryText('');
    setActiveIndex(0);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [queryText]);

  useEffect(() => {
    if (!open) return;
    const activeRow = rowRefs.current[activeIndex];
    activeRow?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setActiveIndex((prev) =>
          filtered.length === 0 ? 0 : Math.min(filtered.length - 1, prev + 1)
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setActiveIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'Enter') {
        if (filtered[activeIndex]) {
          e.preventDefault();
          e.stopPropagation();
          onSelect(filtered[activeIndex]);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, filtered, activeIndex, onSelect, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="barang-search-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl w-[95vw] max-w-6xl h-[88vh] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header & Search */}
        <div className="p-6 border-b border-slate-200 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2
                id="barang-search-modal-title"
                className="font-display text-2xl sm:text-3xl font-bold text-slate-900"
              >
                Cari Barang & Cek Harga
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-1">
                Tekan ↓ / ↑ di keyboard untuk pindah pilihan barang, tekan Enter untuk memilih, Esc untuk tutup.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors shrink-0 cursor-pointer"
              aria-label="Tutup pencarian barang"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="relative">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Ketik nama barang atau kode barcode..."
              className="w-full h-14 pl-12 pr-4 bg-slate-50 border-2 border-slate-300 rounded-xl text-lg font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15"
              autoComplete="off"
            />
          </div>
        </div>

        {/* Table of Barang & Harga 1/2/3 */}
        <div className="flex-1 overflow-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr className="text-sm font-bold text-slate-700">
                <th className="py-3.5 px-5">Barcode</th>
                <th className="py-3.5 px-5">Nama Barang</th>
                <th className="py-3.5 px-4 text-right">Stok</th>
                <th className="py-3.5 px-5 text-right">Harga 1 (Ecer)</th>
                <th className="py-3.5 px-5 text-right">Harga 2 (Kulak)</th>
                <th className="py-3.5 px-5 text-right">Harga 3 (Karton)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-base">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-lg text-slate-500">
                    Tidak ada barang yang cocok dengan "{queryText}".
                  </td>
                </tr>
              ) : (
                filtered.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <tr
                      key={item.id_barang}
                      ref={(el) => {
                        rowRefs.current[idx] = el;
                      }}
                      onClick={() => onSelect(item)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      aria-selected={isActive}
                      className={`cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-teal-700 text-white'
                          : 'hover:bg-slate-100 text-slate-900'
                      }`}
                    >
                      <td
                        className={`py-4 px-5 font-mono text-sm tabular-nums ${
                          isActive ? 'text-teal-100 font-semibold' : 'text-slate-600'
                        }`}
                      >
                        {item.id_barang}
                      </td>
                      <td
                        className={`py-4 px-5 text-lg font-bold ${
                          isActive ? 'text-white' : 'text-slate-900'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {isActive && <span aria-hidden="true">▶</span>}
                          <span>{item.nama_barang}</span>
                        </div>
                      </td>
                      <td
                        className={`py-4 px-4 text-right font-mono text-base font-bold tabular-nums ${
                          isActive
                            ? 'text-white'
                            : item.persediaan <= 0
                            ? 'text-red-600'
                            : item.persediaan <= 5
                            ? 'text-amber-700'
                            : 'text-slate-800'
                        }`}
                      >
                        {item.persediaan} {item.satuan || 'Pcs'}
                      </td>
                      <td
                        className={`py-4 px-5 text-right font-mono text-lg font-bold tabular-nums ${
                          isActive ? 'text-white' : 'text-slate-900'
                        }`}
                      >
                        Rp {formatRupiah(item.harga_jual)}
                      </td>
                      <td
                        className={`py-4 px-5 text-right font-mono text-base font-semibold tabular-nums ${
                          isActive ? 'text-teal-50' : 'text-slate-800'
                        }`}
                      >
                        Rp {formatRupiah(item.harga_diskon)}
                        {item.mindiskon > 0 && (
                          <span
                            className={`block text-xs font-sans ${
                              isActive ? 'text-teal-100' : 'text-slate-500'
                            }`}
                          >
                            Min. {item.mindiskon} {item.satuan || 'Pcs'}
                          </span>
                        )}
                      </td>
                      <td
                        className={`py-4 px-5 text-right font-mono text-base font-semibold tabular-nums ${
                          isActive ? 'text-teal-50' : 'text-slate-800'
                        }`}
                      >
                        Rp {formatRupiah(item.harga_lain)}
                        {item.mindiskon2 > 0 && (
                          <span
                            className={`block text-xs font-sans ${
                              isActive ? 'text-teal-100' : 'text-slate-500'
                            }`}
                          >
                            Min. {item.mindiskon2} {item.satuan || 'Pcs'}
                          </span>
                        )}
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
  );
}
