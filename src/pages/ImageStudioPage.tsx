import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Image as ImageIcon, Download, FileUp, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { useWorkspaceData } from '../features/workspace/WorkspaceDataContext';
import { logHistory } from '../services/firestoreService';
import {
  exportTableData,
  renderTableToCanvas,
  type ImageExportOptions,
  type MultiTabMode,
} from '../utils/tableExporter';

export const ImageStudioPage: React.FC = () => {
  const { user } = useAuth();
  const { activeTable } = useWorkspaceData();
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  const [options, setOptions] = useState<ImageExportOptions>({
    format: 'png',
    quality: 0.94,
    orientation: 'landscape',
    backgroundColor: '#FFFFFF',
    showGridlines: true,
    showRowColHeaders: true,
    useCellColors: true,
    fontFamily: 'Inter, system-ui, sans-serif',
    colWidth: 0, // 0 = Auto-Fit sesuai isi sel agar mirip spreadsheet riil
    rowHeight: 30,
    padding: 10,
    margin: 24,
    watermark: '',
    showBrandLogo: true,
    rowStart: 1,
    rowEnd: 200,
    colStart: 1,
    colEnd: 40,
  });

  const [selectedTabs, setSelectedTabs] = useState<string[]>([]);
  const [multiTabMode, setMultiTabMode] = useState<MultiTabMode>('merged');
  const [downloading, setDownloading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (activeTable?.sheets) {
      setSelectedTabs(Object.keys(activeTable.sheets));
    } else if (activeTable) {
      setSelectedTabs([activeTable.sheetName]);
    }
  }, [activeTable]);

  useEffect(() => {
    if (!activeTable || !previewContainerRef.current) return;
    const container = previewContainerRef.current;
    container.innerHTML = '';
    const tabsToRender =
      multiTabMode === 'split' && selectedTabs.length > 0
        ? [selectedTabs[0]]
        : selectedTabs;
    const canvas = renderTableToCanvas(activeTable, options, tabsToRender);
    canvas.style.maxWidth = '100%';
    canvas.style.height = 'auto';
    canvas.style.borderRadius = '12px';
    canvas.style.boxShadow = '0 4px 20px rgba(0,0,0,0.08)';
    container.appendChild(canvas);
  }, [activeTable, options, selectedTabs, multiTabMode]);

  const handleDownload = async () => {
    if (!activeTable) return;
    setNotice(null);
    try {
      setDownloading(true);
      const outName = await exportTableData(
        activeTable,
        options.format,
        options,
        selectedTabs,
        multiTabMode
      );
      setNotice(`Gambar "${outName}" berhasil diunduh.`);
      if (user) {
        await logHistory(user.uid, {
          action: 'Image Export Studio',
          fileName: outName,
          fileType: options.format.toUpperCase(),
          status: 'success',
        });
      }
    } finally {
      setDownloading(false);
    }
  };

  if (!activeTable) {
    return (
      <div className="glass-card rounded-3xl p-8 sm:p-10 text-center space-y-4">
        <ImageIcon className="w-12 h-12 text-[#10B981] mx-auto" />
        <h1 className="text-xl font-bold">Image Export Studio</h1>
        <p className="text-sm text-[#64748B] max-w-md mx-auto">
          Impor file spreadsheet terlebih dahulu untuk mendesain dan mengekspornya sebagai gambar
          PNG, JPG, atau WEBP.
        </p>
        <Link
          to="/import"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#10B981] text-white text-sm font-semibold"
        >
          <FileUp className="w-4 h-4" />
          <span>Impor Data Sekarang</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Image Export Studio</h1>
          <p className="text-sm text-[#64748B]">
            Atur layout, range baris/kolom, gridlines, watermark, dan kualitas gambar sebelum
            mengunduh.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white font-semibold text-sm cursor-pointer disabled:opacity-60"
        >
          <Download className="w-4.5 h-4.5" />
          <span>{downloading ? 'Mengunduh...' : `Unduh ${options.format.toUpperCase()}`}</span>
        </button>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#065F46] text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Panel Pengaturan */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-4 sm:p-5 space-y-4">
          <h2 className="font-bold text-base">Pengaturan Studio</h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Format</label>
              <select
                value={options.format}
                onChange={(e) =>
                  setOptions({ ...options, format: e.target.value as 'png' | 'jpg' | 'webp' })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
              >
                <option value="png">PNG</option>
                <option value="jpg">JPG</option>
                <option value="webp">WEBP</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Orientasi</label>
              <select
                value={options.orientation}
                onChange={(e) =>
                  setOptions({
                    ...options,
                    orientation: e.target.value as 'portrait' | 'landscape',
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
              >
                <option value="landscape">Landscape</option>
                <option value="portrait">Portrait</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Baris Mulai</label>
              <input
                type="number"
                min={1}
                max={Math.max(activeTable.rows.length, 1)}
                value={options.rowStart}
                onChange={(e) =>
                  setOptions({ ...options, rowStart: Math.max(1, Number(e.target.value)) })
                }
                className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Baris Akhir</label>
              <input
                type="number"
                min={1}
                max={Math.max(activeTable.rows.length, 1)}
                value={options.rowEnd}
                onChange={(e) =>
                  setOptions({ ...options, rowEnd: Math.max(1, Number(e.target.value)) })
                }
                className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Lebar Kolom (0 = Otomatis / Auto-Fit)
            </label>
            <input
              type="number"
              min={0}
              max={400}
              value={options.colWidth}
              onChange={(e) => setOptions({ ...options, colWidth: Number(e.target.value) })}
              className="w-full px-3 py-1.5 rounded-xl glass-input text-xs"
            />
          </div>

          {activeTable.sheets && Object.keys(activeTable.sheets).length > 1 && (
            <div className="space-y-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
              <label className="block text-xs font-semibold">Pilih Tab / Page</label>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {Object.keys(activeTable.sheets).map((sName) => {
                  const checked = selectedTabs.includes(sName);
                  return (
                    <label
                      key={sName}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] cursor-pointer ${
                        checked
                          ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#065F46] dark:text-emerald-200'
                          : 'glass-input opacity-70'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedTabs((p) => [...p, sName]);
                          else setSelectedTabs((p) => p.filter((t) => t !== sName));
                        }}
                        className="w-3 h-3 rounded text-[#10B981]"
                      />
                      <span>{sName}</span>
                    </label>
                  );
                })}
              </div>
              {selectedTabs.length > 1 && (
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setMultiTabMode('merged')}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      multiTabMode === 'merged'
                        ? 'bg-[#10B981] text-white'
                        : 'glass-input'
                    }`}
                  >
                    Digabung (Memanjang)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMultiTabMode('split')}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      multiTabMode === 'split'
                        ? 'bg-[#10B981] text-white'
                        : 'glass-input'
                    }`}
                  >
                    Dipisah (Per File)
                  </button>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1">
              Kualitas ({Math.round(options.quality * 100)}%)
            </label>
            <input
              type="range"
              min={0.3}
              max={1}
              step={0.05}
              value={options.quality}
              onChange={(e) => setOptions({ ...options, quality: Number(e.target.value) })}
              className="w-full accent-[#10B981]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Warna Background</label>
              <input
                type="color"
                value={options.backgroundColor}
                onChange={(e) => setOptions({ ...options, backgroundColor: e.target.value })}
                className="w-full h-9 rounded-lg border border-slate-300 cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Watermark</label>
              <input
                type="text"
                value={options.watermark}
                onChange={(e) => setOptions({ ...options, watermark: e.target.value })}
                placeholder="Opsional..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={options.useCellColors}
                onChange={(e) => setOptions({ ...options, useCellColors: e.target.checked })}
                className="w-4 h-4 rounded text-[#15370D]"
              />
              <span>Gunakan Warna Asli Spreadsheet</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={options.showRowColHeaders}
                onChange={(e) => setOptions({ ...options, showRowColHeaders: e.target.checked })}
                className="w-4 h-4 rounded text-[#15370D]"
              />
              <span>Tampilkan Abjad & Nomor (A,B,C / 1,2,3)</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={options.showGridlines}
                onChange={(e) => setOptions({ ...options, showGridlines: e.target.checked })}
                className="w-4 h-4 rounded text-[#15370D]"
              />
              <span>Tampilkan Grid Tipis (Border tebal asli tetap tampil)</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={options.showBrandLogo}
                onChange={(e) => setOptions({ ...options, showBrandLogo: e.target.checked })}
                className="w-4 h-4 rounded text-[#10B981]"
              />
              <span>Tampilkan Header Logo SHEEV</span>
            </label>
          </div>
        </div>

        {/* Live Preview Canvas */}
        <div className="lg:col-span-8 glass-card rounded-2xl p-4 sm:p-6 overflow-auto flex items-start justify-center">
          <div ref={previewContainerRef} className="w-full flex justify-center" />
        </div>
      </div>
    </div>
  );
};
