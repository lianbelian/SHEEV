import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '../../firebase/firebase';
import { syncUserProfile } from '../../services/userService';
import { logoutUser } from '../../services/authService';
import type { UserProfile } from '../../types/models';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const loadProfile = async (firebaseUser: User) => {
    try {
      const synced = await syncUserProfile(firebaseUser);
      setProfile(synced);
    } catch (err) {
      console.error('[SHEEV] Gagal menyinkronkan profil pengguna:', err);
      // Fallback profil minimal dari objek Firebase Auth agar UI tetap bisa berjalan
      setProfile({
        uid: firebaseUser.uid,
        displayName:
          firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Pengguna SHEEV',
        email: firebaseUser.email || '',
        photoURL: firebaseUser.photoURL || null,
      });
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        await loadProfile(firebaseUser);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const refreshProfile = async () => {
    if (auth.currentUser) {
      await loadProfile(auth.currentUser);
    }
  };

  const logout = async () => {
    await logoutUser();
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
