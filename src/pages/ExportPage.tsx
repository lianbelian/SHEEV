import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FileDown,
  FileUp,
  CheckCircle2,
  AlertCircle,
  Loader2,
  PlusCircle,
  Link2,
} from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { useWorkspaceData } from '../features/workspace/WorkspaceDataContext';
import { logHistory, subscribeSpreadsheets } from '../services/firestoreService';
import { exportTableData, type ExportFormat, type MultiTabMode } from '../utils/tableExporter';
import { importTableFromUrl } from '../utils/urlImporter';
import type { SpreadsheetItem } from '../types/models';

const EXPORT_FORMATS: { id: ExportFormat; label: string; desc: string }[] = [
  { id: 'xlsx', label: 'XLSX', desc: 'Microsoft Excel Workbook' },
  { id: 'csv', label: 'CSV', desc: 'Comma-Separated Values' },
  { id: 'ods', label: 'ODS', desc: 'OpenDocument Spreadsheet' },
  { id: 'pdf', label: 'PDF', desc: 'Dokumen Tabel PDF' },
  { id: 'txt', label: 'TXT', desc: 'Teks Tab-Separated' },
  { id: 'html', label: 'HTML', desc: 'Halaman Tabel Web' },
  { id: 'json', label: 'JSON', desc: 'Array of Objects JSON' },
  { id: 'xml', label: 'XML', desc: 'Extensible Markup Language' },
  { id: 'png', label: 'PNG', desc: 'Gambar Resolusi Tajam' },
  { id: 'jpg', label: 'JPG', desc: 'Gambar Terkompresi' },
  { id: 'webp', label: 'WEBP', desc: 'Gambar Web Modern' },
];

export const ExportPage: React.FC = () => {
  const { user } = useAuth();
  const { activeTable, setActiveTable } = useWorkspaceData();
  const [searchParams] = useSearchParams();

  const [savedSheets, setSavedSheets] = useState<SpreadsheetItem[]>([]);
  const [linkInput, setLinkInput] = useState(searchParams.get('url') || '');
  const [linkName, setLinkName] = useState(searchParams.get('name') || '');
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [selectedTabs, setSelectedTabs] = useState<string[]>([]);
  const [tabSearch, setTabSearch] = useState('');
  const [multiTabMode, setMultiTabMode] = useState<MultiTabMode>('merged');
  const [useCellColors, setUseCellColors] = useState<boolean>(true);
  const [showRowColHeaders, setShowRowColHeaders] = useState<boolean>(true);
  const [showGridlines, setShowGridlines] = useState<boolean>(true);

  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (activeTable?.sheets) {
      setSelectedTabs(Object.keys(activeTable.sheets));
    } else if (activeTable) {
      setSelectedTabs([activeTable.sheetName]);
    } else {
      setSelectedTabs([]);
    }
  }, [activeTable]);

  useEffect(() => {
    if (!user) return;
    return subscribeSpreadsheets(user.uid, setSavedSheets);
  }, [user]);

  const handleLoadFromUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!linkInput.trim()) {
      setNotice({ type: 'error', text: 'Masukkan tautan URL terlebih dahulu.' });
      return;
    }

    try {
      setFetchingUrl(true);
      const parsed = await importTableFromUrl(linkInput, linkName || undefined);
      setActiveTable(parsed);
      setNotice({
        type: 'success',
        text: `Data dari link berhasil dimuat (${parsed.rows.length} baris × ${parsed.headers.length} kolom). Pilih format ekspor di bawah.`,
      });
      if (user) {
        await logHistory(user.uid, {
          action: 'Ambil Data dari Link',
          fileName: parsed.fileName,
          fileType: parsed.sourceFormat,
          status: 'success',
        });
      }
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengambil data dari link.',
      });
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleCreateBlankSheet = () => {
    setActiveTable({
      fileName: 'data-baru-sheev.xlsx',
      sheetName: 'Sheet1',
      headers: ['Nama Item', 'Kategori', 'Jumlah', 'Catatan'],
      rows: [['Contoh Produk', 'Operasional', '10', 'Siap diedit']],
      sourceFormat: 'MANUAL',
    });
  };

  const handleExport = async (format: ExportFormat) => {
    if (!activeTable) return;
    if (activeTable.sheets && selectedTabs.length === 0) {
      setNotice({ type: 'error', text: 'Pilih minimal satu tab/page untuk diekspor.' });
      return;
    }
    setNotice(null);
    try {
      setExportingFormat(format);
      const outputName = await exportTableData(
        activeTable,
        format,
        { useCellColors, showRowColHeaders, showGridlines },
        selectedTabs,
        multiTabMode
      );
      setNotice({
        type: 'success',
        text: `File "${outputName}" berhasil dibuat dan diunduh ke perangkat Anda.`,
      });
      if (user) {
        await logHistory(user.uid, {
          action: 'Export File',
          fileName: outputName,
          fileType: format.toUpperCase(),
          status: 'success',
        });
      }
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengekspor data.',
      });
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold">Export Engine</h1>
        <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
          Ekspor data hasil impor atau ambil langsung dari tautan URL / Spreadsheet Library ke 11
          format dokumen dan gambar.
        </p>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs sm:text-sm flex items-start gap-2.5 backdrop-blur-md ${
            notice.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-[#065F46] dark:text-emerald-200'
              : 'bg-rose-500/15 border-rose-500/30 text-rose-700 dark:text-rose-200'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4.5 h-4.5 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4.5 h-4.5 shrink-0 mt-0.5" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Panel Export dari Link / Library */}
      <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <Link2 className="w-4.5 h-4.5 text-[#10B981]" />
          <h2 className="font-bold text-sm sm:text-base">Export Langsung dari Link / Library</h2>
        </div>

        <form onSubmit={handleLoadFromUrl} className="space-y-3">
          {savedSheets.length > 0 && (
            <div>
              <label className="block text-xs font-semibold mb-1">
                Pilih dari Spreadsheet Library Tersimpan (Opsional)
              </label>
              <select
                value=""
                onChange={(e) => {
                  const found = savedSheets.find((s) => s.id === e.target.value);
                  if (found) {
                    setLinkInput(found.url);
                    setLinkName(found.name);
                  }
                }}
                className="w-full px-3.5 py-2 rounded-xl glass-input text-xs sm:text-sm"
              >
                <option value="">— Pilih tautan dari Library Anda —</option>
                {savedSheets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.url.slice(0, 45)}...)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="url"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              placeholder="Tempel link Google Sheets publik atau URL file (.csv, .xlsx, .json)..."
              className="flex-1 px-3.5 py-2.5 rounded-xl glass-input text-xs sm:text-sm"
            />
            <button
              type="submit"
              disabled={fetchingUrl}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#15370D] hover:bg-[#234d19] text-[#FFF2B4] text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60 shrink-0 active:scale-95 transition-transform"
            >
              {fetchingUrl ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Link2 className="w-4 h-4" />
              )}
              <span>{fetchingUrl ? 'Mengambil Data...' : 'Muat Data dari Link'}</span>
            </button>
          </div>
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
            Catatan: Untuk Google Sheets, pastikan izin berbagi sudah diatur ke{' '}
            <em>"Anyone with the link can view"</em> agar bisa dibaca oleh browser.
          </p>
        </form>
      </section>

      {!activeTable ? (
        <div className="glass-card rounded-3xl p-8 sm:p-10 text-center space-y-4">
          <FileDown className="w-11 h-11 text-[#10B981] mx-auto" />
          <h2 className="text-lg font-bold">Belum Ada Data Tabel yang Dimuat</h2>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 max-w-md mx-auto">
            Muat data dari link di atas, impor file melalui Import Engine, atau buat tabel kosong
            baru untuk mulai mengekspor.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
            <Link
              to="/import"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold"
            >
              <FileUp className="w-4 h-4" />
              <span>Buka Import Engine</span>
            </Link>
            <button
              type="button"
              onClick={handleCreateBlankSheet}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl glass-input text-sm font-semibold cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Buat Tabel Baru</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#10B981] uppercase">Data Siap Ekspor</p>
              <h2 className="font-bold text-base sm:text-lg">{activeTable.fileName}</h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                {activeTable.rows.length} baris × {activeTable.headers.length} kolom • Sumber:{' '}
                {activeTable.sourceFormat}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-xl p-1 glass-input">
                <button
                  type="button"
                  onClick={() => setUseCellColors(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    useCellColors
                      ? 'bg-[#15370D] text-[#FFF2B4]'
                      : 'text-[#64748B] dark:text-slate-300'
                  }`}
                >
                  Pakai Warna Asli
                </button>
                <button
                  type="button"
                  onClick={() => setUseCellColors(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    !useCellColors
                      ? 'bg-[#15370D] text-[#FFF2B4]'
                      : 'text-[#64748B] dark:text-slate-300'
                  }`}
                >
                  Polos (Tanpa Warna)
                </button>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={showRowColHeaders}
                  onChange={(e) => setShowRowColHeaders(e.target.checked)}
                  className="w-3.5 h-3.5 rounded text-[#15370D]"
                />
                <span>Abjad & Nomor (A,B,C / 1,2,3)</span>
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={showGridlines}
                  onChange={(e) => setShowGridlines(e.target.checked)}
                  className="w-3.5 h-3.5 rounded text-[#15370D]"
                />
                <span>Grid Tipis</span>
              </label>
              <Link
                to="/import"
                className="text-xs font-semibold text-[#15370D] dark:text-[#E5CD82] hover:underline"
              >
                Edit di Smart Preview →
              </Link>
            </div>
          </div>

          {/* Filter & Pemilihan Tab/Page jika terdeteksi multi-tab */}
          {activeTable.sheets && Object.keys(activeTable.sheets).length > 1 && (
            <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm">
                    Filter Tab / Page Terdeteksi ({Object.keys(activeTable.sheets).length} Tab)
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    Centang tab mana saja yang ingin disertakan saat ekspor (XLSX/ODS/PDF mendukung
                    multi-tab). Klik nama tab untuk melihat datanya.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedTabs(Object.keys(activeTable.sheets!))}
                    className="px-2.5 py-1 rounded-lg glass-input text-xs font-semibold cursor-pointer"
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedTabs([])}
                    className="px-2.5 py-1 rounded-lg glass-input text-xs font-semibold cursor-pointer"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>

              {Object.keys(activeTable.sheets).length > 5 && (
                <input
                  type="text"
                  value={tabSearch}
                  onChange={(e) => setTabSearch(e.target.value)}
                  placeholder="Cari nama tab..."
                  className="w-full sm:w-64 px-3 py-1.5 rounded-xl glass-input text-xs"
                />
              )}

              <div className="flex flex-wrap gap-2">
                {Object.keys(activeTable.sheets)
                  .filter((sName) =>
                    sName.toLowerCase().includes(tabSearch.trim().toLowerCase())
                  )
                  .map((sName) => {
                    const checked = selectedTabs.includes(sName);
                    const isPreview = activeTable.sheetName === sName;
                    return (
                      <div
                        key={sName}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition-all ${
                          checked
                            ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#065F46] dark:text-emerald-200'
                            : 'glass-input opacity-70'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedTabs((prev) => [...prev, sName]);
                            } else {
                              setSelectedTabs((prev) => prev.filter((t) => t !== sName));
                            }
                          }}
                          className="w-3.5 h-3.5 rounded text-[#10B981] cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const target = activeTable.sheets![sName];
                            setActiveTable({
                              ...activeTable,
                              sheetName: sName,
                              headers: target.headers,
                              rows: target.rows,
                              merges: target.merges,
                              cellStyles: target.cellStyles,
                              isRawGrid: target.isRawGrid,
                            });
                          }}
                          className={`cursor-pointer ${isPreview ? 'font-bold underline' : 'font-medium'}`}
                        >
                          {sName}
                        </button>
                      </div>
                    );
                  })}
              </div>

              {selectedTabs.length > 1 && (
                <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <p className="text-xs font-bold">Mode Output Multi-Tab ({selectedTabs.length} tab dipilih)</p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      Pilih digabung memanjang ke bawah dengan spasi (1 file) atau dipisah per tab.
                    </p>
                  </div>
                  <div className="inline-flex rounded-xl p-1 glass-input">
                    <button
                      type="button"
                      onClick={() => setMultiTabMode('merged')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        multiTabMode === 'merged'
                          ? 'bg-[#10B981] text-white'
                          : 'text-[#64748B] dark:text-slate-300'
                      }`}
                    >
                      Digabung (1 File)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMultiTabMode('split')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        multiTabMode === 'split'
                          ? 'bg-[#10B981] text-white'
                          : 'text-[#64748B] dark:text-slate-300'
                      }`}
                    >
                      Dipisah (Per Tab)
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {EXPORT_FORMATS.map((fmt) => {
              const isBusy = exportingFormat === fmt.id;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  disabled={exportingFormat !== null}
                  onClick={() => handleExport(fmt.id)}
                  className="glass-card rounded-2xl p-4 sm:p-5 hover:border-[#10B981] hover:shadow-md transition-all text-left flex flex-col justify-between gap-3 cursor-pointer disabled:opacity-60"
                >
                  <div>
                    <span className="inline-block px-2.5 py-1 rounded-lg bg-[#10B981]/15 text-[#065F46] dark:text-emerald-300 text-xs font-bold">
                      .{fmt.label}
                    </span>
                    <p className="text-xs sm:text-sm font-semibold mt-3">{fmt.desc}</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#10B981]">
                    {isBusy ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Memproses...</span>
                      </>
                    ) : (
                      <>
                        <FileDown className="w-4 h-4" />
                        <span>Unduh {fmt.label}</span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
