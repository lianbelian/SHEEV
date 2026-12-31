import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileSpreadsheet,
  FolderKanban,
  FileUp,
  FileDown,
  Image as ImageIcon,
  History,
  Star,
  User,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { useSettings } from '../features/settings/SettingsContext';
import { SheevLogo } from '../components/brand/SheevMascot';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    title: 'Utama',
    items: [
      { to: '/dashboard', label: 'Beranda', icon: LayoutDashboard },
      { to: '/favorites', label: 'Favorit Saya', icon: Star },
    ],
  },
  {
    title: 'Penyimpanan Link',
    items: [
      { to: '/spreadsheets', label: 'Daftar Link', icon: FileSpreadsheet },
      { to: '/folders', label: 'Folder Rapi', icon: FolderKanban },
    ],
  },
  {
    title: 'Ubah & Olah File',
    items: [
      { to: '/import', label: 'Masukan File', icon: FileUp },
      { to: '/export', label: 'Simpan / Export', icon: FileDown },
      { to: '/image-studio', label: 'Buat Gambar', icon: ImageIcon },
      { to: '/history', label: 'Riwayat', icon: History },
    ],
  },
  {
    title: 'Akun & Bantuan',
    items: [
      { to: '/profile', label: 'Profil Saya', icon: User },
      { to: '/settings', label: 'Pengaturan', icon: Settings },
    ],
  },
];

export const AppLayout: React.FC = () => {
  const { profile, user, logout } = useAuth();
  const { settings, updateSettings } = useSettings();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const displayName = profile?.displayName || user?.displayName || 'Pengguna SHEEV';
  const email = profile?.email || user?.email || '';
  const photoURL = profile?.photoURL || user?.photoURL || null;
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const toggleTheme = () => {
    updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
  };

  const handleLogout = async () => {
    try {
      setLoggingOut(true);
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const renderGroups = (onNavigate?: () => void) =>
    navGroups.map((group) => (
      <div key={group.title} className="space-y-1">
        <p className="px-3.5 text-[11px] font-bold uppercase tracking-wider text-[#728E6D] dark:text-[#E5CD82]/80 mb-1.5">
          {group.title}
        </p>
        {group.items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
                  isActive
                    ? 'bg-[#15370D] text-[#FFF2B4] dark:bg-[#E5CD82] dark:text-[#15370D] font-semibold shadow-sm'
                    : 'text-[#15370D]/80 dark:text-slate-300 hover:bg-[#728E6D]/12 dark:hover:bg-white/10'
                }`
              }
            >
              <Icon className="w-4.5 h-4.5 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    ));

  return (
    <div className="min-h-screen text-[#15370D] dark:text-slate-100 flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 glass-sidebar border-r z-30">
        <div className="px-5 py-5 border-b border-[#728E6D]/15 dark:border-white/10">
          <SheevLogo showTagline size="sm" />
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {renderGroups()}
        </nav>

        <div className="p-3 border-t border-[#728E6D]/15 dark:border-white/10">
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-60"
          >
            <LogOut className="w-4.5 h-4.5 shrink-0" />
            <span>{loggingOut ? 'Keluar...' : 'Keluar Akun'}</span>
          </button>
        </div>
      </aside>

      {/* Sidebar Drawer Mobile dengan Animasi Slide-In Halus */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#15370D]/45 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-76 max-w-[84vw] glass-sidebar border-r h-full shadow-2xl flex flex-col z-10 animate-slide-in">
            <div className="px-5 py-4 border-b border-[#728E6D]/15 dark:border-white/10 flex items-center justify-between">
              <SheevLogo showTagline size="sm" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-full text-[#15370D] dark:text-slate-200 hover:bg-[#728E6D]/15 cursor-pointer"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {renderGroups(() => setMobileMenuOpen(false))}
            </nav>
            <div className="p-3 border-t border-[#728E6D]/15 dark:border-white/10">
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
              >
                <LogOut className="w-4.5 h-4.5" />
                <span>{loggingOut ? 'Keluar...' : 'Keluar Akun'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Area Konten Utama */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Topbar Ringkas & Bersih */}
        <header className="sticky top-0 z-20 glass-sidebar border-b px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 lg:hidden min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="w-10 h-10 rounded-full glass-input flex items-center justify-center text-[#15370D] dark:text-[#FFF2B4] active:scale-95 transition-transform cursor-pointer shrink-0"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <SheevLogo size="sm" />
          </div>

          <div className="hidden lg:block">
            <p className="text-xs font-medium text-[#728E6D] dark:text-[#E5CD82]">
              SHEEV Workspace • <span className="font-semibold">Your Data, Your Format.</span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={settings.theme === 'dark' ? 'Aktifkan Light Mode' : 'Aktifkan Dark Mode'}
              title={settings.theme === 'dark' ? 'Ubah ke Light Mode' : 'Ubah ke Dark Mode'}
              className="w-10 h-10 rounded-full glass-input flex items-center justify-center hover:border-[#728E6D] active:scale-95 transition-all cursor-pointer"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4.5 h-4.5 text-[#FFF2B4]" />
              ) : (
                <Moon className="w-4.5 h-4.5 text-[#15370D]" />
              )}
            </button>

            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-label="Menu profil"
                aria-expanded={profileMenuOpen}
                className="flex items-center gap-2.5 rounded-full p-0.5 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer active:scale-95"
              >
                <div className="text-right hidden sm:block pl-2">
                  <p className="text-sm font-bold leading-tight">{displayName}</p>
                  <p className="text-xs text-[#728E6D] dark:text-slate-400 truncate max-w-[180px]">
                    {email}
                  </p>
                </div>

                {photoURL ? (
                  <img
                    src={photoURL}
                    alt={displayName}
                    className="w-9 h-9 rounded-full object-cover border-2 border-[#E5CD82]"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#15370D] text-[#FFF2B4] dark:bg-[#E5CD82] dark:text-[#15370D] font-bold text-sm flex items-center justify-center">
                    {initials || 'S'}
                  </div>
                )}
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2.5 w-60 glass-card rounded-2xl p-2 shadow-xl z-40 animate-fade-up">
                  <div className="px-3 py-2 border-b border-[#728E6D]/15 dark:border-white/10 mb-1.5">
                    <p className="text-sm font-bold truncate">{displayName}</p>
                    <p className="text-xs text-[#728E6D] dark:text-slate-400 truncate">{email}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/profile');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium hover:bg-[#728E6D]/12 dark:hover:bg-white/10 transition-colors cursor-pointer text-left"
                  >
                    <User className="w-4 h-4 text-[#15370D] dark:text-[#E5CD82]" />
                    <span>Pengaturan Akun</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/settings');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium hover:bg-[#728E6D]/12 dark:hover:bg-white/10 transition-colors cursor-pointer text-left"
                  >
                    <Settings className="w-4 h-4 text-[#15370D] dark:text-[#E5CD82]" />
                    <span>Pengaturan</span>
                  </button>

                  <div className="my-1.5 border-t border-[#728E6D]/15 dark:border-white/10" />

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void handleLogout();
                    }}
                    disabled={loggingOut}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer text-left disabled:opacity-60"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{loggingOut ? 'Keluar...' : 'Logout'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Konten Halaman */}
        <main className="flex-1 px-4 py-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto animate-fade-up">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
