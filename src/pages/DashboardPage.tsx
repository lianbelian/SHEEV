import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileSpreadsheet,
  FolderKanban,
  FileUp,
  FileDown,
  Image as ImageIcon,
  Star,
  History,
  Settings,
  ExternalLink,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import {
  markSpreadsheetOpened,
  subscribeFolders,
  subscribeSpreadsheets,
} from '../services/firestoreService';
import type { FolderItem, SpreadsheetItem } from '../types/models';

const QUICK_MENU = [
  { to: '/import', label: 'Masukan File', icon: FileUp },
  { to: '/export', label: 'Simpan / Export', icon: FileDown },
  { to: '/spreadsheets', label: 'Daftar Link', icon: FileSpreadsheet },
  { to: '/folders', label: 'Folder Rapi', icon: FolderKanban },
  { to: '/image-studio', label: 'Buat Gambar', icon: ImageIcon },
  { to: '/favorites', label: 'Favorit', icon: Star },
  { to: '/history', label: 'Riwayat', icon: History },
  { to: '/settings', label: 'Pengaturan', icon: Settings },
];

export const DashboardPage: React.FC = () => {
  const { profile, user } = useAuth();
  const displayName = profile?.displayName || user?.displayName || 'Pengguna';

  const [spreadsheets, setSpreadsheets] = useState<SpreadsheetItem[]>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const unsub1 = subscribeSpreadsheets(
      user.uid,
      (items) => {
        setSpreadsheets(items);
        setLoading(false);
      },
      () => setLoading(false)
    );
    const unsub2 = subscribeFolders(user.uid, setFolders);
    return () => {
      unsub1();
      unsub2();
    };
  }, [user]);

  const recentSheets = spreadsheets.slice(0, 3);

  const handleOpenLink = async (item: SpreadsheetItem) => {
    window.open(item.url, '_blank', 'noopener,noreferrer');
    if (user && item.id) {
      await markSpreadsheetOpened(user.uid, item.id, item.name);
    }
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header Hangat ala Referensi Mobile — Simpel & Mudah Dipahami */}
      <section className="rounded-[28px] overflow-hidden shadow-lg border border-[#E5CD82]/35 bg-gradient-to-br from-[#15370D] via-[#264D1C] to-[#728E6D] text-white">
        <div className="p-6 sm:p-8 pb-8">
          <p className="text-xs font-medium text-[#FFF2B4]/90 tracking-wide">
            Selamat Datang, {displayName}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1.5 leading-snug">
            Kelola Data Anda,
            <br />
            Jadi Lebih Mudah.
          </h1>
          <p className="text-xs sm:text-sm text-white/80 mt-2 max-w-md">
            Pilih menu lingkaran di bawah untuk memasukkan file, mengubah format, atau membuka
            tautan spreadsheet Anda.
          </p>
        </div>

        {/* Panel Putih/Glass Melengkung dengan Grid Ikon Lingkaran (4 Kolom di HP) */}
        <div className="bg-white/92 dark:bg-[#121C10]/95 backdrop-blur-xl text-[#15370D] dark:text-[#F4F5F0] rounded-t-[30px] p-5 sm:p-7">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm sm:text-base font-bold">Menu Utama</h2>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#FFF2B4] text-[#15370D]">
              {loading ? '...' : `${spreadsheets.length} Link • ${folders.length} Folder`}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-y-5 gap-x-2 sm:gap-5">
            {QUICK_MENU.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group flex flex-col items-center text-center gap-2 transition-transform duration-200 active:scale-95"
                >
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#F5F4EC] dark:bg-white/10 border border-[#E5CD82]/45 group-hover:bg-[#FFF2B4] group-hover:border-[#15370D]/30 dark:group-hover:bg-[#E5CD82]/25 flex items-center justify-center shadow-xs transition-all duration-200 group-hover:-translate-y-0.5">
                    <Icon className="w-6 h-6 text-[#15370D] dark:text-[#FFF2B4]" />
                  </div>
                  <span className="text-[11px] sm:text-xs font-semibold leading-tight text-[#15370D] dark:text-slate-200">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Kartu Ringkas: Ubah File / Link Sekali Klik */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFF2B4] text-[#15370D] text-[11px] font-bold mb-1.5">
            Cara Cepat
          </span>
          <h2 className="font-bold text-base sm:text-lg">
            Punya Link Google Sheets atau Foto Tabel?
          </h2>
          <p className="text-xs sm:text-sm text-[#5B6658] dark:text-slate-400 mt-0.5">
            Langsung ubah menjadi Excel, PDF, atau Gambar dengan 1 langkah mudah.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
          <Link
            to="/import"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#15370D] hover:bg-[#234d19] text-[#FFF2B4] text-sm font-semibold transition-all active:scale-95"
          >
            <span>Masukan File / Foto</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/export"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#E5CD82] hover:bg-[#dcc06b] text-[#15370D] text-sm font-semibold transition-all active:scale-95"
          >
            <span>Export dari Link</span>
          </Link>
        </div>
      </section>

      {/* Daftar Terbaru (Maksimal 3 agar tidak padat) */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between mb-3.5">
          <h2 className="font-bold text-base">Link Terbaru Anda</h2>
          <Link
            to="/spreadsheets"
            className="text-xs font-bold text-[#15370D] dark:text-[#E5CD82] hover:underline"
          >
            Lihat Semua →
          </Link>
        </div>

        {recentSheets.length === 0 ? (
          <div className="text-center py-6 space-y-2">
            <p className="text-sm text-[#5B6658] dark:text-slate-400">
              Belum ada link spreadsheet yang disimpan.
            </p>
            <Link
              to="/spreadsheets"
              className="inline-block text-xs font-bold text-[#15370D] dark:text-[#FFF2B4] underline"
            >
              + Tambah Link Pertama
            </Link>
          </div>
        ) : (
          <div className="space-y-2.5">
            {recentSheets.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-white/60 dark:bg-white/5 border border-[#E5CD82]/30 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{item.name}</p>
                  <p className="text-xs text-[#5B6658] dark:text-slate-400 truncate">
                    {item.category || 'Umum'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenLink(item)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#15370D] text-[#FFF2B4] text-xs font-semibold shrink-0 cursor-pointer active:scale-95 transition-transform"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
