import React, { useRef, useState } from 'react';
import {
  FileUp,
  Loader2,
  AlertCircle,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { useWorkspaceData } from '../features/workspace/WorkspaceDataContext';
import { logHistory } from '../services/firestoreService';
import {
  parseDocxFile,
  parseHtmlFile,
  parseJsonFile,
  parseSpreadsheetBinary,
  parseTextOrCsv,
  parseXmlFile,
} from '../utils/tableParser';
import { inspectPdfFile, parsePdfPages } from '../utils/pdfParser';
import { runOcrOnImageFile } from '../utils/ocrParser';
import { SmartPreviewEditor } from '../components/import/SmartPreviewEditor';

const SUPPORTED_EXTENSIONS = [
  'xlsx',
  'xls',
  'ods',
  'csv',
  'txt',
  'json',
  'xml',
  'html',
  'htm',
  'docx',
  'pdf',
  'png',
  'jpg',
  'jpeg',
  'webp',
];

export const ImportPage: React.FC = () => {
  const { user } = useAuth();
  const { activeTable, setActiveTable } = useWorkspaceData();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // State khusus konfigurasi PDF sebelum ekstraksi
  const [pendingPdfFile, setPendingPdfFile] = useState<File | null>(null);
  const [pdfNumPages, setPdfNumPages] = useState(0);
  const [pdfPageInput, setPdfPageInput] = useState('1');
  const [pdfEnableOcr, setPdfEnableOcr] = useState(true);

  const parsePageRange = (input: string, maxPages: number): number[] => {
    const pages = new Set<number>();
    const parts = input.split(',').map((p) => p.trim());
    for (const part of parts) {
      if (part.includes('-')) {
        const [a, b] = part.split('-').map((n) => parseInt(n.trim(), 10));
        if (!Number.isNaN(a) && !Number.isNaN(b)) {
          for (let i = Math.min(a, b); i <= Math.max(a, b); i++) {
            if (i >= 1 && i <= maxPages) pages.add(i);
          }
        }
      } else {
        const num = parseInt(part, 10);
        if (!Number.isNaN(num) && num >= 1 && num <= maxPages) {
          pages.add(num);
        }
      }
    }
    return Array.from(pages).sort((a, b) => a - b);
  };

  const handleFileSelected = async (file: File) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setPendingPdfFile(null);

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!SUPPORTED_EXTENSIONS.includes(ext)) {
      setErrorMsg(
        `Format ".${ext}" tidak didukung. Format yang didukung: ${SUPPORTED_EXTENSIONS.join(', ').toUpperCase()}.`
      );
      return;
    }

    try {
      setProcessing(true);
      setProgressPct(10);
      setProgressText(`Membaca file ${file.name}...`);

      if (ext === 'pdf') {
        const info = await inspectPdfFile(file);
        setPendingPdfFile(file);
        setPdfNumPages(info.numPages);
        setPdfPageInput(info.numPages > 1 ? `1-${Math.min(info.numPages, 3)}` : '1');
        setProcessing(false);
        return;
      }

      let parsed;
      if (ext === 'xlsx' || ext === 'xls' || ext === 'ods') {
        parsed = await parseSpreadsheetBinary(file);
      } else if (ext === 'csv' || ext === 'txt') {
        parsed = await parseTextOrCsv(file);
      } else if (ext === 'json') {
        parsed = await parseJsonFile(file);
      } else if (ext === 'xml') {
        parsed = await parseXmlFile(file);
      } else if (ext === 'html' || ext === 'htm') {
        parsed = await parseHtmlFile(file);
      } else if (ext === 'docx') {
        parsed = await parseDocxFile(file);
      } else {
        // PNG / JPG / JPEG / WEBP -> Image to Spreadsheet OCR lokal
        parsed = await runOcrOnImageFile(file, 'ind+eng', (status, pct) => {
          setProgressText(`OCR Lokal (${status})...`);
          setProgressPct(pct);
        });
      }

      setActiveTable(parsed);
      setSuccessMsg(`File "${file.name}" berhasil diproses secara lokal di browser.`);
      if (user) {
        await logHistory(user.uid, {
          action:
            ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'webp'
              ? 'Import Gambar (OCR)'
              : 'Import File',
          fileName: file.name,
          fileType: ext.toUpperCase(),
          status: 'success',
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memproses file yang dipilih.'
      );
    } finally {
      setProcessing(false);
      setProgressPct(0);
    }
  };

  const handleProcessPdf = async () => {
    if (!pendingPdfFile) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const selectedPages = parsePageRange(pdfPageInput, pdfNumPages);
    if (selectedPages.length === 0) {
      setErrorMsg(`Masukkan rentang halaman yang valid antara 1 sampai ${pdfNumPages}.`);
      return;
    }

    try {
      setProcessing(true);
      const parsed = await parsePdfPages(
        pendingPdfFile,
        selectedPages,
        pdfEnableOcr,
        (msg, pct) => {
          setProgressText(msg);
          setProgressPct(pct);
        }
      );
      setActiveTable(parsed);
      setSuccessMsg(
        `Berhasil mengekstrak ${selectedPages.length} halaman dari "${pendingPdfFile.name}".`
      );
      if (user) {
        await logHistory(user.uid, {
          action: 'Import PDF',
          fileName: pendingPdfFile.name,
          fileType: 'PDF',
          status: 'success',
        });
      }
      setPendingPdfFile(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengekstrak tabel dari PDF.'
      );
    } finally {
      setProcessing(false);
      setProgressPct(0);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Import Engine & Konversi Lokal</h1>
        <p className="text-sm text-[#64748B]">
          Unggah XLSX, CSV, TXT, JSON, XML, HTML, DOCX (Word), PDF, atau Gambar (OCR). Seluruh
          pemrosesan berjalan lokal di browser Anda.
        </p>
      </div>

      {/* Zona Drag & Drop */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) void handleFileSelected(f);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`rounded-3xl border-2 border-dashed p-6 sm:p-10 text-center cursor-pointer transition-all glass-card ${
          dragging
            ? '!border-[#10B981] bg-[#10B981]/15'
            : 'border-slate-300/80 dark:border-white/20 hover:border-[#10B981]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept={SUPPORTED_EXTENSIONS.map((e) => `.${e}`).join(',')}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFileSelected(f);
            e.target.value = '';
          }}
        />
        <div className="w-14 h-14 rounded-2xl bg-[#FFF2B4] text-[#15370D] flex items-center justify-center mx-auto mb-4">
          <FileUp className="w-7 h-7" />
        </div>
        <p className="font-bold text-base">Pilih atau Tarik File ke Sini</p>
        <p className="text-xs text-[#5B6658] dark:text-slate-400 mt-1">
          Mendukung Excel, CSV, PDF, Word, dan Foto Tabel
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 mt-4 text-[11px] text-[#64748B]">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800">
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#10B981]" /> XLSX, CSV, TXT, ODS
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800">
            <FileText className="w-3.5 h-3.5 text-[#10B981]" /> JSON, XML, HTML, DOCX, PDF
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800">
            <ImageIcon className="w-3.5 h-3.5 text-[#10B981]" /> PNG, JPG, WEBP (OCR)
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      {processing && (
        <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between text-sm font-semibold">
            <span className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#10B981]" />
              {progressText || 'Memproses file...'}
            </span>
            <span>{progressPct}%</span>
          </div>
          <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#10B981] transition-all duration-200"
              style={{ width: `${Math.max(progressPct, 10)}%` }}
            />
          </div>
        </div>
      )}

      {/* Panel Pemilihan Halaman PDF */}
      {pendingPdfFile && (
        <div className="glass-card rounded-2xl p-4 sm:p-5 border-[#10B981]/50 space-y-4">
          <div>
            <h2 className="font-bold text-base">Pengaturan Ekstraksi PDF</h2>
            <p className="text-xs text-[#64748B]">
              File <strong>{pendingPdfFile.name}</strong> memiliki{' '}
              <strong>{pdfNumPages} halaman</strong>.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Pilih Halaman (contoh: 1, 2-4)
              </label>
              <input
                type="text"
                value={pdfPageInput}
                onChange={(e) => setPdfPageInput(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
            <label className="flex items-center gap-2.5 text-sm cursor-pointer pt-5">
              <input
                type="checkbox"
                checked={pdfEnableOcr}
                onChange={(e) => setPdfEnableOcr(e.target.checked)}
                className="w-4 h-4 rounded text-[#10B981]"
              />
              <span>Aktifkan OCR lokal jika halaman berupa hasil scan</span>
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleProcessPdf}
              className="px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold cursor-pointer"
            >
              Ekstrak Tabel PDF
            </button>
            <button
              type="button"
              onClick={() => setPendingPdfFile(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold cursor-pointer"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-[#065F46] text-sm flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Smart Import Preview */}
      {activeTable && (
        <SmartPreviewEditor table={activeTable} onChange={setActiveTable} />
      )}
    </div>
  );
};
