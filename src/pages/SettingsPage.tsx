import React, { useState } from 'react';
import { Sun, Moon, Smartphone, Shield, Info, CheckCircle2 } from 'lucide-react';
import { useSettings } from '../features/settings/SettingsContext';
import type { ExportDefaultFormat } from '../types/models';

export const SettingsPage: React.FC = () => {
  const { settings, updateSettings, canInstallPWA, isStandalonePWA, promptInstallPWA } =
    useSettings();
  const [installMessage, setInstallMessage] = useState<string | null>(null);

  const handleInstall = async () => {
    const accepted = await promptInstallPWA();
    setInstallMessage(
      accepted
        ? 'SHEEV berhasil dipasang ke perangkat Anda!'
        : 'Pemasangan dibatalkan. Anda dapat memasangnya kapan saja melalui menu browser.'
    );
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pengaturan Aplikasi</h1>
        <p className="text-sm text-[#64748B]">
          Sesuaikan tampilan, bahasa, preferensi ekspor, dan pemasangan PWA SHEEV.
        </p>
      </div>

      {/* Tampilan & Bahasa */}
      <section className="glass-card rounded-2xl p-5 sm:p-6 space-y-5">
        <h2 className="font-bold text-base">Tampilan & Preferensi</h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Mode Tema</p>
            <p className="text-xs text-[#64748B]">Pilih tampilan terang atau gelap.</p>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-1 bg-slate-50 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => updateSettings({ theme: 'light' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                settings.theme === 'light'
                  ? 'bg-white text-[#111827] shadow-xs'
                  : 'text-[#64748B]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ theme: 'dark' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                settings.theme === 'dark'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-[#64748B]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dark</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-sm font-semibold">Bahasa Antarmuka</p>
            <p className="text-xs text-[#64748B]">Bahasa utama aplikasi SHEEV.</p>
          </div>
          <select
            value={settings.language}
            onChange={(e) => updateSettings({ language: e.target.value as 'id' | 'en' })}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
          >
            <option value="id">Bahasa Indonesia</option>
            <option value="en">English</option>
          </select>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-sm font-semibold">Format Ekspor Default</p>
            <p className="text-xs text-[#64748B]">Format pilihan utama saat mengekspor data.</p>
          </div>
          <select
            value={settings.defaultExportFormat}
            onChange={(e) =>
              updateSettings({ defaultExportFormat: e.target.value as ExportDefaultFormat })
            }
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
          >
            <option value="xlsx">XLSX (Excel)</option>
            <option value="csv">CSV</option>
            <option value="pdf">PDF</option>
            <option value="json">JSON</option>
            <option value="png">PNG (Gambar)</option>
          </select>
        </div>
      </section>

      {/* PWA Install */}
      <section className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Smartphone className="w-5 h-5 text-[#10B981]" />
          <h2 className="font-bold text-base">Aplikasi PWA (Add to Home Screen)</h2>
        </div>

        {isStandalonePWA ? (
          <div className="p-3 rounded-xl bg-emerald-50 text-[#065F46] text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Anda sedang menjalankan SHEEV dalam mode aplikasi terpasang (Standalone PWA).</span>
          </div>
        ) : canInstallPWA ? (
          <div className="space-y-2">
            <p className="text-xs text-[#64748B]">
              Perangkat Anda mendukung pemasangan aplikasi langsung ke layar utama.
            </p>
            <button
              type="button"
              onClick={handleInstall}
              className="px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold cursor-pointer"
            >
              Install Aplikasi SHEEV
            </button>
          </div>
        ) : (
          <div className="text-xs text-[#64748B] space-y-1.5 leading-relaxed">
            <p>
              <strong>Android (Chrome):</strong> Tekan ikon menu ⋮ di pojok kanan atas → pilih{' '}
              <em>Install app</em> atau <em>Tambahkan ke layar utama</em>.
            </p>
            <p>
              <strong>iPhone / iPad (Safari):</strong> Tekan ikon <em>Share</em> (kotak panah ke
              atas) → pilih <em>Add to Home Screen</em>.
            </p>
            <p>
              <strong>Laptop / Desktop (Chrome / Edge):</strong> Klik ikon install di sebelah kanan
              address bar browser.
            </p>
          </div>
        )}

        {installMessage && (
          <p className="text-xs font-semibold text-[#065F46]">{installMessage}</p>
        )}
      </section>

      {/* Info, Privacy, & Terms */}
      <section className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Info className="w-5 h-5 text-[#10B981]" />
          <h2 className="font-bold text-base">Informasi Aplikasi & Kebijakan</h2>
        </div>
        <div className="text-xs text-[#64748B] space-y-3 leading-relaxed">
          <p>
            <strong>SHEEV v1.0.0</strong> — <em>Your Data, Your Format.</em>
          </p>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1">
            <p className="font-semibold text-[#111827] dark:text-white flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#10B981]" /> Kebijakan Privasi (Privacy Policy)
            </p>
            <p>
              Seluruh file yang Anda impor (XLSX, CSV, PDF, DOCX, dan gambar OCR) diproses secara
              lokal di dalam browser perangkat Anda dan tidak diunggah ke server pihak ketiga. Data
              tautan spreadsheet, folder, favorit, dan riwayat disimpan secara privat di Cloud
              Firestore sesuai UID akun Anda.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1">
            <p className="font-semibold text-[#111827] dark:text-white">
              Ketentuan Penggunaan (Terms of Service)
            </p>
            <p>
              SHEEV adalah alat bantu pengelolaan tautan dan konversi dokumen lokal. Pengguna
              bertanggung jawab atas keabsahan tautan dan verifikasi hasil OCR sebelum digunakan
              untuk keputusan bisnis atau keuangan.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
