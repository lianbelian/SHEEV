import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthContext';
import { SheevIcon } from '../brand/SheevMascot';

/**
 * Pelindung rute privat: hanya mengizinkan pengguna yang sudah login.
 */
export const ProtectedRoute: React.FC = () => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] px-4">
        <SheevIcon className="w-14 h-14 animate-bounce mb-4" />
        <p className="text-sm font-medium text-[#64748B]">Memuat ruang kerja SHEEV...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
};

/**
 * Pelindung rute publik (Login/Register): mengarahkan ke /dashboard jika sudah login.
 */
export const PublicOnlyRoute: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] px-4">
        <SheevIcon className="w-14 h-14 animate-bounce mb-4" />
        <p className="text-sm font-medium text-[#64748B]">Memeriksa sesi Anda...</p>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};
