import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Sparkles,
  FileDown,
  Image as ImageIcon,
  AlertTriangle,
  Columns3,
  Rows3,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../features/auth/AuthContext';
import { logHistory } from '../../services/firestoreService';
import { exportTableData, type ExportFormat } from '../../utils/tableExporter';
import type { SpreadsheetTableData } from '../../types/models';

interface SmartPreviewEditorProps {
  table: SpreadsheetTableData;
  onChange: (updated: SpreadsheetTableData) => void;
}

type ColType = 'text' | 'number' | 'date';

export const SmartPreviewEditor: React.FC<SmartPreviewEditorProps> = ({ table, onChange }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [colTypes, setColTypes] = useState<Record<number, ColType>>({});
  const [dedupeMessage, setDedupeMessage] = useState<string | null>(null);
  const [quickFormat, setQuickFormat] = useState<ExportFormat>('xlsx');
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const handleQuickExport = async () => {
    try {
      setExporting(true);
      setExportNotice(null);
      const outName = await exportTableData(table, quickFormat);
      setExportNotice(`Berhasil diekspor sebagai "${outName}".`);
      if (user) {
        await logHistory(user.uid, {
          action: 'Quick Export',
          fileName: outName,
          fileType: quickFormat.toUpperCase(),
          status: 'success',
        });
      }
    } finally {
      setExporting(false);
    }
  };

  const handleHeaderChange = (colIdx: number, value: string) => {
    const nextHeaders = [...table.headers];
    nextHeaders[colIdx] = value;
    onChange({ ...table, headers: nextHeaders });
  };

  const handleCellChange = (rowIdx: number, colIdx: number, value: string) => {
    const nextRows = table.rows.map((r, i) =>
      i === rowIdx ? r.map((c, j) => (j === colIdx ? value : c)) : r
    );
    onChange({ ...table, rows: nextRows });
  };

  const handleAddRow = () => {
    const emptyRow = new Array(table.headers.length).fill('');
    onChange({ ...table, rows: [...table.rows, emptyRow] });
  };

  const handleDeleteRow = (rowIdx: number) => {
    onChange({ ...table, rows: table.rows.filter((_, i) => i !== rowIdx) });
  };

  const handleAddColumn = () => {
    const nextHeaders = [...table.headers, `Kolom ${table.headers.length + 1}`];
    const nextRows = table.rows.map((r) => [...r, '']);
    onChange({ ...table, headers: nextHeaders, rows: nextRows });
  };

  const handleDeleteColumn = (colIdx: number) => {
    if (table.headers.length <= 1) return;
    const nextHeaders = table.headers.filter((_, i) => i !== colIdx);
    const nextRows = table.rows.map((r) => r.filter((_, i) => i !== colIdx));
    onChange({ ...table, headers: nextHeaders, rows: nextRows });
  };

  const handleRemoveDuplicates = () => {
    const seen = new Set<string>();
    const uniqueRows: string[][] = [];
    for (const row of table.rows) {
      const key = JSON.stringify(row.map((c) => c.trim().toLowerCase()));
      if (!seen.has(key)) {
        seen.add(key);
        uniqueRows.push(row);
      }
    }
    const removed = table.rows.length - uniqueRows.length;
    onChange({ ...table, rows: uniqueRows });
    setDedupeMessage(
      removed > 0
        ? `${removed} baris duplikat berhasil dihapus.`
        : 'Tidak ditemukan baris duplikat.'
    );
  };

  const handleChangeColType = (colIdx: number, nextType: ColType) => {
    setColTypes((prev) => ({ ...prev, [colIdx]: nextType }));
    if (nextType === 'number') {
      const converted = table.rows.map((r) =>
        r.map((c, j) => {
          if (j !== colIdx) return c;
          const numeric = c.replace(/[^\d.,-]/g, '').replace(',', '.');
          return numeric || c;
        })
      );
      onChange({ ...table, rows: converted });
    }
  };

  const handleSwitchSheet = (sheetName: string) => {
    if (!table.sheets || !table.sheets[sheetName]) return;
    const selected = table.sheets[sheetName];
    onChange({
      ...table,
      sheetName,
      headers: selected.headers,
      rows: selected.rows,
      merges: selected.merges,
      cellStyles: selected.cellStyles,
      isRawGrid: selected.isRawGrid,
    });
  };

  return (
    <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold">Smart Import Preview</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#065F46] text-xs font-semibold">
              {table.sourceFormat}
            </span>
            {table.ocrConfidence !== undefined && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  table.ocrConfidence >= 75
                    ? 'bg-emerald-100 text-[#065F46]'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                Keyakinan OCR: {table.ocrConfidence}%
              </span>
            )}
          </div>
          <p className="text-xs text-[#64748B] mt-1">
            {table.fileName} • {table.rows.length} baris × {table.headers.length} kolom. Edit
            langsung sel atau header di bawah sebelum ekspor.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAddRow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Rows3 className="w-3.5 h-3.5" />
            <span>+ Baris</span>
          </button>
          <button
            type="button"
            onClick={handleAddColumn}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Columns3 className="w-3.5 h-3.5" />
            <span>+ Kolom</span>
          </button>
          <button
            type="button"
            onClick={handleRemoveDuplicates}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
            <span>Hapus Duplikat</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/export')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Lanjut ke Export</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/image-studio')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#065F46] hover:bg-[#047857] text-white text-xs font-semibold cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Image Studio</span>
          </button>
        </div>
      </div>

      {/* Pilihan Worksheet untuk XLSX multi-sheet */}
      {table.sheets && Object.keys(table.sheets).length > 1 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-semibold text-[#64748B]">Worksheet:</span>
          {Object.keys(table.sheets).map((sName) => (
            <button
              key={sName}
              type="button"
              onClick={() => handleSwitchSheet(sName)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                table.sheetName === sName
                  ? 'bg-[#10B981] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-[#64748B]'
              }`}
            >
              {sName}
            </button>
          ))}
        </div>
      )}

      {table.warnings && table.warnings.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
          {table.warnings.map((w, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {dedupeMessage && (
        <p className="text-xs font-semibold text-[#065F46] bg-emerald-50 px-3 py-2 rounded-xl">
          {dedupeMessage}
        </p>
      )}

      {/* Bar Quick Export Langsung ke Format Lain */}
      <div className="p-3.5 rounded-2xl bg-[#10B981]/10 border border-[#10B981]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-[#065F46] dark:text-emerald-300">
            Ekspor Langsung ke Format Lain
          </p>
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
            Unduh hasil edit tabel ini langsung ke format pilihan Anda.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={quickFormat}
            onChange={(e) => setQuickFormat(e.target.value as ExportFormat)}
            className="px-3 py-2 rounded-xl glass-input text-xs font-semibold"
          >
            <option value="xlsx">XLSX (Excel)</option>
            <option value="csv">CSV</option>
            <option value="ods">ODS</option>
            <option value="pdf">PDF</option>
            <option value="txt">TXT</option>
            <option value="html">HTML</option>
            <option value="json">JSON</option>
            <option value="xml">XML</option>
            <option value="png">PNG</option>
            <option value="jpg">JPG</option>
            <option value="webp">WEBP</option>
          </select>
          <button
            type="button"
            onClick={handleQuickExport}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />}
            <span>{exporting ? 'Mengekspor...' : 'Unduh'}</span>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div className="p-3 rounded-xl bg-emerald-500/15 text-[#065F46] dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* Tabel Editable */}
      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl max-h-[460px]">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800">
            <tr>
              <th className="p-2 border-b border-r border-slate-200 dark:border-slate-700 w-10 text-center text-[#64748B]">
                #
              </th>
              {table.headers.map((header, colIdx) => (
                <th
                  key={colIdx}
                  className="p-2 border-b border-r border-slate-200 dark:border-slate-700 min-w-[150px] text-left"
                >
                  <div className="flex items-center gap-1 mb-1">
                    <input
                      type="text"
                      value={header}
                      onChange={(e) => handleHeaderChange(colIdx, e.target.value)}
                      className="w-full bg-white dark:bg-slate-900 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 font-bold focus:outline-none focus:border-[#10B981]"
                    />
                    {table.headers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteColumn(colIdx)}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                        title="Hapus kolom"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <select
                    value={colTypes[colIdx] || 'text'}
                    onChange={(e) => handleChangeColType(colIdx, e.target.value as ColType)}
                    className="w-full text-[10px] px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#64748B]"
                  >
                    <option value="text">Tipe: Teks</option>
                    <option value="number">Tipe: Angka</option>
                    <option value="date">Tipe: Tanggal</option>
                  </select>
                </th>
              ))}
              <th className="p-2 border-b border-slate-200 dark:border-slate-700 w-10" />
            </tr>
          </thead>
          <tbody>
            {table.rows.length === 0 ? (
              <tr>
                <td
                  colSpan={table.headers.length + 2}
                  className="p-6 text-center text-[#64748B]"
                >
                  Belum ada baris data. Klik "+ Baris" untuk menambahkan.
                </td>
              </tr>
            ) : (
              table.rows.map((row, rowIdx) => (
                <tr
                  key={rowIdx}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800"
                >
                  <td className="p-2 border-r border-slate-200 dark:border-slate-800 text-center text-[#64748B] font-medium">
                    {rowIdx + 1}
                  </td>
                  {table.headers.map((_, colIdx) => (
                    <td
                      key={colIdx}
                      className="p-1 border-r border-slate-200 dark:border-slate-800"
                    >
                      <input
                        type="text"
                        value={row[colIdx] ?? ''}
                        onChange={(e) => handleCellChange(rowIdx, colIdx, e.target.value)}
                        className="w-full px-2 py-1 rounded bg-transparent focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-[#10B981]"
                      />
                    </td>
                  ))}
                  <td className="p-1 text-center">
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(rowIdx)}
                      className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                      title="Hapus baris"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex justify-start">
        <button
          type="button"
          onClick={handleAddRow}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#065F46] hover:text-[#10B981] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Baris Baru</span>
        </button>
      </div>
    </div>
  );
};
