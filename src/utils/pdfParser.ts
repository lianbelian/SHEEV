import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { SpreadsheetTableData } from '../types/models';
import { normalizeMatrix } from './tableParser';
import { runOcrOnCanvas } from './ocrParser';

// Konfigurasi worker PDF.js secara lokal agar berjalan di Vite tanpa CDN eksternal
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfInfo {
  numPages: number;
}

/**
 * Membaca jumlah halaman PDF.
 */
export async function inspectPdfFile(file: File): Promise<PdfInfo> {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  return { numPages: pdf.numPages };
}

interface TextToken {
  str: string;
  x: number;
  y: number;
}

/**
 * Mengelompokkan token teks PDF berdasarkan koordinat Y (baris) dan X (kolom).
 */
function groupTokensToRows(tokens: TextToken[]): string[][] {
  if (tokens.length === 0) return [];

  // Urutkan dari atas ke bawah (Y terbesar ke terkecil pada koordinat PDF), lalu kiri ke kanan
  const sorted = [...tokens].sort((a, b) => {
    if (Math.abs(a.y - b.y) > 4) return b.y - a.y;
    return a.x - b.x;
  });

  const rows: TextToken[][] = [];
  for (const token of sorted) {
    const lastRow = rows[rows.length - 1];
    if (!lastRow || Math.abs(lastRow[0].y - token.y) > 5) {
      rows.push([token]);
    } else {
      lastRow.push(token);
    }
  }

  return rows.map((row) => {
    const ordered = row.sort((a, b) => a.x - b.x);
    // Gabungkan token yang jarak horizontalnya sangat dekat dalam satu sel
    const cells: string[] = [];
    let current = '';
    let prevEndX = -999;

    for (const tok of ordered) {
      if (prevEndX !== -999 && tok.x - prevEndX > 14) {
        cells.push(current.trim());
        current = tok.str;
      } else {
        current = current ? `${current} ${tok.str}` : tok.str;
      }
      prevEndX = tok.x + tok.str.length * 4.5;
    }
    if (current.trim()) cells.push(current.trim());
    return cells;
  });
}

/**
 * Mengekstrak tabel dari halaman PDF yang dipilih.
 * Jika PDF tidak memiliki layer teks (PDF scan) dan `enableOcrFallback` aktif,
 * halaman dirender ke canvas dan diproses oleh OCR lokal.
 */
export async function parsePdfPages(
  file: File,
  selectedPages: number[],
  enableOcrFallback: boolean,
  onProgress?: (message: string, percent: number) => void
): Promise<SpreadsheetTableData> {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const pagesToRead = selectedPages
    .filter((p) => p >= 1 && p <= pdf.numPages)
    .sort((a, b) => a - b);

  if (pagesToRead.length === 0) {
    throw new Error('Pilih minimal satu halaman PDF yang valid.');
  }

  const allMatrix: string[][] = [];
  const warnings: string[] = [];
  const confidences: number[] = [];

  for (let idx = 0; idx < pagesToRead.length; idx++) {
    const pageNum = pagesToRead[idx];
    onProgress?.(
      `Memproses halaman PDF ${pageNum} (${idx + 1}/${pagesToRead.length})...`,
      Math.round(((idx + 0.3) / pagesToRead.length) * 100)
    );

    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    const tokens: TextToken[] = [];
    for (const item of textContent.items) {
      if ('str' in item && item.str.trim()) {
        const transform = item.transform as number[];
        tokens.push({
          str: item.str,
          x: transform[4] ?? 0,
          y: transform[5] ?? 0,
        });
      }
    }

    if (tokens.length > 0) {
      const pageRows = groupTokensToRows(tokens);
      allMatrix.push(...pageRows);
    } else if (enableOcrFallback) {
      onProgress?.(
        `Halaman ${pageNum} terdeteksi sebagai scan. Menjalankan OCR lokal...`,
        Math.round(((idx + 0.6) / pagesToRead.length) * 100)
      );

      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        warnings.push(`Gagal menyiapkan canvas OCR untuk halaman ${pageNum}.`);
        continue;
      }

      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const ocrResult = await runOcrOnCanvas(canvas, `Halaman ${pageNum}`);
      if (ocrResult.ocrConfidence !== undefined) {
        confidences.push(ocrResult.ocrConfidence);
      }
      if (ocrResult.headers.length > 0) {
        allMatrix.push(ocrResult.headers, ...ocrResult.rows);
      }
      if (ocrResult.warnings) {
        warnings.push(...ocrResult.warnings);
      }
    } else {
      warnings.push(
        `Halaman ${pageNum} tidak memiliki teks yang dapat dipilih (kemungkinan PDF hasil scan). Aktifkan opsi OCR Scan untuk membacanya.`
      );
    }
  }

  if (allMatrix.length === 0) {
    throw new Error(
      'Tidak ada teks atau tabel yang berhasil diekstrak dari halaman PDF yang dipilih.'
    );
  }

  const { headers, rows } = normalizeMatrix(allMatrix);
  const avgConfidence =
    confidences.length > 0
      ? Math.round(confidences.reduce((a, b) => a + b, 0) / confidences.length)
      : undefined;

  return {
    fileName: file.name,
    sheetName: `PDF (${pagesToRead.length} hal.)`,
    headers,
    rows,
    sourceFormat: 'PDF',
    ocrConfidence: avgConfidence,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}
