import { createWorker } from 'tesseract.js';
import type { SpreadsheetTableData } from '../types/models';
import { normalizeMatrix } from './tableParser';

/**
 * Mengubah teks hasil OCR menjadi baris & kolom berdasarkan tab, multi-spasi, atau pemisah `|`.
 */
function parseOcrTextToMatrix(text: string): string[][] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return lines.map((line) => {
    if (line.includes('|')) {
      return line
        .split('|')
        .map((c) => c.trim())
        .filter((c, idx, arr) => !(idx === 0 && c === '') && !(idx === arr.length - 1 && c === ''));
    }
    if (line.includes('\t')) {
      return line.split('\t').map((c) => c.trim());
    }
    // Pisahkan berdasarkan 2+ spasi berturut-turut (umum pada tabel hasil OCR)
    const multiSpaceSplit = line.split(/\s{2,}/).map((c) => c.trim());
    if (multiSpaceSplit.length > 1) {
      return multiSpaceSplit;
    }
    return [line];
  });
}

/**
 * Menjalankan OCR lokal di browser terhadap file gambar (PNG, JPG, JPEG, WEBP).
 */
export async function runOcrOnImageFile(
  file: File,
  language: string = 'ind+eng',
  onProgress?: (status: string, percent: number) => void
): Promise<SpreadsheetTableData> {
  const worker = await createWorker(language, 1, {
    logger: (m) => {
      if (m.status && typeof m.progress === 'number') {
        onProgress?.(m.status, Math.round(m.progress * 100));
      }
    },
  });

  try {
    const result = await worker.recognize(file);
    const confidence = Math.round(result.data.confidence);
    const rawText = result.data.text || '';
    const matrix = parseOcrTextToMatrix(rawText);

    if (matrix.length === 0) {
      throw new Error(
        'Tidak ada teks yang terbaca dari gambar ini. Pastikan gambar jelas, tidak buram, dan memiliki kontras yang cukup.'
      );
    }

    const { headers, rows } = normalizeMatrix(matrix);
    const warnings: string[] = [
      `Tingkat keyakinan OCR: ${confidence}%. Periksa dan koreksi sel secara manual sebelum mengekspor.`,
    ];
    if (confidence < 65) {
      warnings.push(
        'Keyakinan OCR tergolong rendah (<65%). Sebagian karakter mungkin tidak akurat.'
      );
    }

    return {
      fileName: file.name,
      sheetName: 'Hasil OCR',
      headers,
      rows,
      sourceFormat: file.name.split('.').pop()?.toUpperCase() || 'IMAGE',
      ocrConfidence: confidence,
      warnings,
    };
  } finally {
    await worker.terminate();
  }
}

/**
 * Menjalankan OCR lokal terhadap elemen HTMLCanvasElement (misalnya halaman PDF scan).
 */
export async function runOcrOnCanvas(
  canvas: HTMLCanvasElement,
  label: string = 'Scan'
): Promise<SpreadsheetTableData> {
  const worker = await createWorker('ind+eng');
  try {
    const result = await worker.recognize(canvas);
    const confidence = Math.round(result.data.confidence);
    const matrix = parseOcrTextToMatrix(result.data.text || '');
    const { headers, rows } = normalizeMatrix(matrix);
    return {
      fileName: `${label}.png`,
      sheetName: label,
      headers,
      rows,
      sourceFormat: 'OCR',
      ocrConfidence: confidence,
      warnings:
        confidence < 65
          ? [`OCR ${label} memiliki keyakinan ${confidence}%. Mohon verifikasi hasil secara manual.`]
          : undefined,
    };
  } finally {
    await worker.terminate();
  }
}
