import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { updateProfile } from 'firebase/auth';
import { User, Mail, LogOut, Save, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { auth } from '../firebase/firebase';
import { syncUserProfile } from '../services/userService';

export const ProfilePage: React.FC = () => {
  const { user, profile, refreshProfile, logout } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(
    profile?.displayName || user?.displayName || ''
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const photoURL = profile?.photoURL || user?.photoURL || null;
  const email = profile?.email || user?.email || '';

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    if (!displayName.trim() || displayName.trim().length < 2) {
      setNotice({ type: 'error', text: 'Nama tampilan minimal terdiri dari 2 karakter.' });
      return;
    }

    try {
      setSaving(true);
      setNotice(null);
      await updateProfile(auth.currentUser, { displayName: displayName.trim() });
      await syncUserProfile(auth.currentUser, displayName.trim());
      await refreshProfile();
      setNotice({ type: 'success', text: 'Nama tampilan berhasil diperbarui.' });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memperbarui profil.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Profil Pengguna</h1>
        <p className="text-sm text-[#64748B]">
          Kelola identitas akun SHEEV yang tersinkronisasi dengan Firebase Authentication & Firestore.
        </p>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-sm flex items-center gap-2.5 ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-[#065F46]'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />
          ) : (
            <AlertCircle className="w-4.5 h-4.5 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-6">
        <div className="flex items-center gap-4">
          {photoURL ? (
            <img
              src={photoURL}
              alt={displayName}
              className="w-16 h-16 rounded-full object-cover border-2 border-[#10B981]"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-[#10B981]/15 text-[#065F46] font-bold text-xl flex items-center justify-center border border-[#10B981]/30">
              {(displayName || 'S').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="font-bold text-lg">{displayName || 'Pengguna SHEEV'}</h2>
            <p className="text-sm text-[#64748B]">{email}</p>
          </div>
        </div>

        <form onSubmit={handleSaveName} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Nama Tampilan</label>
            <div className="relative">
              <User className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Alamat Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                disabled
                value={email}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-sm text-[#64748B]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? 'Menyimpan...' : 'Simpan Profil'}</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-sm font-semibold cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar dari Akun</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
