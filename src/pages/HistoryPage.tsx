import React, { useEffect, useMemo, useState } from 'react';
import { History, Trash2, Loader2 } from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { deleteHistoryItem, subscribeHistory } from '../services/firestoreService';
import type { HistoryItem } from '../types/models';

export const HistoryPage: React.FC = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');

  useEffect(() => {
    if (!user) return;
    return subscribeHistory(
      user.uid,
      (data) => {
        setItems(data);
        setLoading(false);
      },
      () => setLoading(false)
    );
  }, [user]);

  const formatTimestamp = (ts: unknown): { label: string; isoDate: string } => {
    if (!ts) return { label: 'Baru saja', isoDate: '' };
    const date =
      typeof (ts as { toDate?: () => Date }).toDate === 'function'
        ? (ts as { toDate: () => Date }).toDate()
        : new Date(String(ts));
    return {
      label: date.toLocaleString('id-ID'),
      isoDate: date.toISOString().slice(0, 10),
    };
  };

  const uniqueActions = useMemo(() => {
    return Array.from(new Set(items.map((i) => i.action)));
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const matchAction = actionFilter === 'ALL' || item.action === actionFilter;
      const { isoDate } = formatTimestamp(item.createdAt);
      const matchDate = !dateFilter || isoDate === dateFilter;
      return matchAction && matchDate;
    });
  }, [items, actionFilter, dateFilter]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <History className="w-5 h-5 sm:w-6 sm:h-6 text-[#10B981]" />
          <span>Riwayat Aktivitas</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
          Catatan otomatis aktivitas import, export, tautan spreadsheet, dan perubahan folder.
        </p>
      </div>

      <div className="glass-card p-3.5 sm:p-4 rounded-2xl flex flex-col sm:flex-row gap-2.5 sm:gap-3">
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl glass-input text-sm"
        >
          <option value="ALL">Semua Jenis Aktivitas</option>
          {uniqueActions.map((act) => (
            <option key={act} value={act}>
              {act}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl glass-input text-sm"
        />
        {dateFilter && (
          <button
            type="button"
            onClick={() => setDateFilter('')}
            className="px-3 py-2 rounded-xl glass-input text-xs font-semibold cursor-pointer"
          >
            Reset Tanggal
          </button>
        )}
      </div>

      {loading ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#10B981] mx-auto" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <p className="font-semibold text-sm sm:text-base">Belum ada riwayat aktivitas</p>
        </div>
      ) : (
        <div className="glass-card rounded-2xl divide-y divide-slate-200/60 dark:divide-white/10">
          {filtered.map((item) => {
            const { label } = formatTimestamp(item.createdAt);
            return (
              <div key={item.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">{item.action}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-[#065F46] dark:text-emerald-300 text-[11px] font-semibold">
                      {item.fileType}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                    {item.fileName} • {label}
                  </p>
                </div>
                {item.id && (
                  <button
                    type="button"
                    onClick={() => user && deleteHistoryItem(user.uid, item.id!)}
                    className="p-2 rounded-lg text-[#64748B] hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer shrink-0"
                    title="Hapus riwayat"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
