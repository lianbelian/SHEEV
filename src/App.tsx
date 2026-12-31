import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { isFirebaseConfigured } from './firebase/firebase';
import { AuthProvider } from './features/auth/AuthContext';
import { SettingsProvider } from './features/settings/SettingsContext';
import { WorkspaceDataProvider } from './features/workspace/WorkspaceDataContext';
import { ProtectedRoute, PublicOnlyRoute } from './components/auth/ProtectedRoute';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { SpreadsheetsPage } from './pages/SpreadsheetsPage';
import { FoldersPage } from './pages/FoldersPage';
import { ImportPage } from './pages/ImportPage';
import { ExportPage } from './pages/ExportPage';
import { ImageStudioPage } from './pages/ImageStudioPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { HistoryPage } from './pages/HistoryPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-lg w-full glass-card rounded-3xl p-7 space-y-4 text-center">
          <h1 className="text-xl font-bold text-[#15370D] dark:text-[#FFF2B4]">
            Konfigurasi Firebase Belum Terpasang di Hosting
          </h1>
          <p className="text-sm text-[#5B6658] dark:text-slate-300 leading-relaxed">
            Environment Variables Firebase (<code>VITE_FIREBASE_API_KEY</code>,{' '}
            <code>VITE_FIREBASE_PROJECT_ID</code>, dll.) belum terpasang saat build di Vercel.
          </p>
          <p className="text-xs text-[#5B6658] dark:text-slate-400">
            Tambahkan seluruh variabel dari file <code>.env.local</code> ke{' '}
            <strong>Vercel → Settings → Environment Variables</strong>, lalu lakukan{' '}
            <strong>Redeploy</strong>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <SettingsProvider>
      <AuthProvider>
        <WorkspaceDataProvider>
          <BrowserRouter>
            <Routes>
              {/* Rute Publik (Login & Registrasi) */}
              <Route element={<PublicOnlyRoute />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
              </Route>

              {/* Rute Terlindungi */}
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/spreadsheets" element={<SpreadsheetsPage />} />
                  <Route path="/folders" element={<FoldersPage />} />
                  <Route path="/import" element={<ImportPage />} />
                  <Route path="/export" element={<ExportPage />} />
                  <Route path="/image-studio" element={<ImageStudioPage />} />
                  <Route path="/favorites" element={<FavoritesPage />} />
                  <Route path="/history" element={<HistoryPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </BrowserRouter>
        </WorkspaceDataProvider>
      </AuthProvider>
    </SettingsProvider>
  );
};

export default App;
