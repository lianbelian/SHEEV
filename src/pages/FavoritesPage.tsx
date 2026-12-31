import React, { useEffect, useState } from 'react';
import { Star, ExternalLink, Loader2 } from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import {
  markSpreadsheetOpened,
  subscribeSpreadsheets,
  toggleFavoriteSpreadsheet,
} from '../services/firestoreService';
import type { SpreadsheetItem } from '../types/models';

export const FavoritesPage: React.FC = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<SpreadsheetItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    return subscribeSpreadsheets(
      user.uid,
      (data) => {
        setItems(data.filter((s) => s.isFavorite));
        setLoading(false);
      },
      () => setLoading(false)
    );
  }, [user]);

  const handleOpen = async (item: SpreadsheetItem) => {
    window.open(item.url, '_blank', 'noopener,noreferrer');
    if (user && item.id) {
      await markSpreadsheetOpened(user.uid, item.id, item.name);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <Star className="w-5 h-5 sm:w-6 sm:h-6 text-amber-500 fill-amber-500" />
          <span>Spreadsheet Favorit</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
          Daftar tautan spreadsheet prioritas yang tersinkronisasi dengan Cloud Firestore.
        </p>
      </div>

      {loading ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#10B981] mx-auto" />
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <Star className="w-10 h-10 text-[#64748B] mx-auto mb-3 opacity-50" />
          <p className="font-semibold text-sm sm:text-base">Belum ada spreadsheet favorit</p>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-1">
            Tekan ikon bintang pada Spreadsheet Library untuk menambahkannya ke sini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="glass-card rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <h3 className="font-bold text-sm sm:text-base truncate">{item.name}</h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                  {item.url}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpen(item)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#10B981] text-white text-xs font-semibold cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka</span>
                </button>
                <button
                  type="button"
                  onClick={() => user && toggleFavoriteSpreadsheet(user.uid, item)}
                  className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                  title="Hapus dari favorit"
                >
                  <Star className="w-4.5 h-4.5 text-amber-500 fill-amber-500" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
