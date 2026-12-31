import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import type { CellStyleInfo, MergeRange, SheetTabContent, SpreadsheetTableData } from '../types/models';
import { extractXlsxStylesBySheet } from './xlsxStyleParser';

/**
 * Menghasilkan label kolom gaya spreadsheet: A, B, C, ..., Z, AA, AB, dst.
 */
export function getSpreadsheetColLabel(index: number): string {
  let label = '';
  let n = index;
  while (n >= 0) {
    label = String.fromCharCode((n % 26) + 65) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

/**
 * Mengekstrak worksheet XLSX/ODS persis seperti bentuk grid riilnya (mempertahankan baris kosong & merge cells,
 * menggunakan huruf kolom A, B, C... sebagai header tanpa mengarang "Kolom 2" atau memaksa baris 1 jadi header).
 */
export function extractRawSheetContent(
  sheet: XLSX.WorkSheet,
  cellStyles?: Record<string, CellStyleInfo>
): SheetTabContent {
  const ref = sheet['!ref'];
  if (!ref) {
    return { headers: ['A'], rows: [], merges: [], cellStyles, isRawGrid: true };
  }

  const range = XLSX.utils.decode_range(ref);
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: true,
    raw: false,
  });

  // Pangkas baris kosong berlebih di paling bawah saja, pertahankan baris kosong di atas & tengah
  let lastNonEmptyRow = rawMatrix.length - 1;
  while (
    lastNonEmptyRow >= 0 &&
    rawMatrix[lastNonEmptyRow].every((c) => String(c ?? '').trim() === '')
  ) {
    lastNonEmptyRow--;
  }

  const trimmedRows = rawMatrix.slice(0, Math.max(lastNonEmptyRow + 1, 0));

  // Cari kolom terakhir yang benar-benar berisi data atau termasuk dalam merge cell
  let maxColIndex = 0;
  trimmedRows.forEach((row) => {
    row.forEach((cell, cIdx) => {
      if (String(cell ?? '').trim() !== '' && cIdx > maxColIndex) {
        maxColIndex = cIdx;
      }
    });
  });

  const merges: MergeRange[] = (sheet['!merges'] || []).map((m) => ({
    s: { r: m.s.r - range.s.r, c: m.s.c - range.s.c },
    e: { r: m.e.r - range.s.r, c: m.e.c - range.s.c },
  }));

  merges.forEach((m) => {
    if (m.e.c > maxColIndex) maxColIndex = m.e.c;
  });

  const colCount = Math.max(maxColIndex + 1, 1);
  const headers = Array.from({ length: colCount }, (_, i) => getSpreadsheetColLabel(i));
  const rows = trimmedRows.map((row) =>
    Array.from({ length: colCount }, (_, cIdx) => {
      const val = row[cIdx];
      return val === null || val === undefined ? '' : String(val);
    })
  );

  return {
    headers,
    rows,
    merges,
    cellStyles,
    isRawGrid: true,
  };
}

/**
 * Membersihkan matriks 2D agar jumlah kolom seragam dan semua sel bertipe string.
 */
export function normalizeMatrix(rawRows: unknown[][]): { headers: string[]; rows: string[][] } {
  const cleaned = rawRows
    .map((row) => row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))))
    .filter((row) => row.some((cell) => cell.trim() !== ''));

  if (cleaned.length === 0) {
    return { headers: ['Kolom 1'], rows: [] };
  }

  const maxCols = Math.max(...cleaned.map((r) => r.length), 1);
  const padded = cleaned.map((r) => {
    const copy = [...r];
    while (copy.length < maxCols) copy.push('');
    return copy;
  });

  const headers = padded[0].map((h, idx) => (h.trim() ? h.trim() : `Kolom ${idx + 1}`));
  const rows = padded.slice(1);
  return { headers, rows };
}

/**
 * Mendeteksi delimiter paling cocok untuk file teks/CSV.
 */
function detectDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).slice(0, 10).join('\n');
  const candidates = [',', ';', '\t', '|'];
  let best = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    const lines = sample.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length === 0) continue;
    const counts = lines.map((l) => l.split(delim).length - 1);
    const total = counts.reduce((a, b) => a + b, 0);
    if (total > bestScore && total > 0) {
      bestScore = total;
      best = delim;
    }
  }
  return best;
}

/**
 * Mem-parse baris teks berdelimiter dengan dukungan tanda kutip sederhana.
 */
function parseDelimitedText(text: string, delimiter: string): string[][] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  return lines.map((line) => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  });
}

/**
 * Mem-parse file XLSX / XLS / ODS menggunakan SheetJS di browser dengan mempertahankan bentuk riilnya.
 */
export async function parseSpreadsheetBinary(file: File): Promise<SpreadsheetTableData> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const stylesBySheet = await extractXlsxStylesBySheet(buffer, workbook);

  const sheetsMap: Record<string, SheetTabContent> = {};
  for (const sheetName of workbook.SheetNames) {
    sheetsMap[sheetName] = extractRawSheetContent(
      workbook.Sheets[sheetName],
      stylesBySheet[sheetName]
    );
  }

  const firstSheet = workbook.SheetNames[0] || 'Sheet1';
  const primary = sheetsMap[firstSheet] || { headers: ['A'], rows: [], merges: [], isRawGrid: true };

  return {
    fileName: file.name,
    sheetName: firstSheet,
    sheets: sheetsMap,
    headers: primary.headers,
    rows: primary.rows,
    merges: primary.merges,
    cellStyles: primary.cellStyles,
    isRawGrid: true,
    sourceFormat: file.name.split('.').pop()?.toUpperCase() || 'XLSX',
  };
}

/**
 * Mem-parse file CSV atau TXT.
 */
export async function parseTextOrCsv(file: File): Promise<SpreadsheetTableData> {
  const text = await file.text();
  const ext = file.name.split('.').pop()?.toUpperCase() || 'TXT';
  const delimiter = detectDelimiter(text);
  const matrix = parseDelimitedText(text, delimiter);
  const { headers, rows } = normalizeMatrix(matrix);

  return {
    fileName: file.name,
    sheetName: 'Sheet1',
    headers,
    rows,
    sourceFormat: ext,
  };
}

/**
 * Mem-parse file JSON menjadi tabel datar.
 */
export async function parseJsonFile(file: File): Promise<SpreadsheetTableData> {
  const text = await file.text();
  const parsed: unknown = JSON.parse(text);

  let arr: unknown[] = [];
  if (Array.isArray(parsed)) {
    arr = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    const firstArrayKey = Object.keys(obj).find((k) => Array.isArray(obj[k]));
    arr = firstArrayKey ? (obj[firstArrayKey] as unknown[]) : [obj];
  } else {
    arr = [[String(parsed)]];
  }

  if (arr.length === 0) {
    return {
      fileName: file.name,
      sheetName: 'JSON',
      headers: ['Data'],
      rows: [],
      sourceFormat: 'JSON',
      warnings: ['File JSON kosong atau tidak berisi array data.'],
    };
  }

  if (Array.isArray(arr[0])) {
    const { headers, rows } = normalizeMatrix(arr as unknown[][]);
    return { fileName: file.name, sheetName: 'JSON', headers, rows, sourceFormat: 'JSON' };
  }

  const keySet = new Set<string>();
  arr.forEach((item) => {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      Object.keys(item as Record<string, unknown>).forEach((k) => keySet.add(k));
    }
  });

  const headers = Array.from(keySet);
  if (headers.length === 0) {
    return {
      fileName: file.name,
      sheetName: 'JSON',
      headers: ['Nilai'],
      rows: arr.map((v) => [String(v)]),
      sourceFormat: 'JSON',
    };
  }

  const rows = arr.map((item) => {
    const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return headers.map((h) => {
      const val = rec[h];
      if (val === null || val === undefined) return '';
      return typeof val === 'object' ? JSON.stringify(val) : String(val);
    });
  });

  return {
    fileName: file.name,
    sheetName: 'JSON',
    headers,
    rows,
    sourceFormat: 'JSON',
  };
}

/**
 * Mem-parse file XML menggunakan DOMParser di browser.
 */
export async function parseXmlFile(file: File): Promise<SpreadsheetTableData> {
  const text = await file.text();
  const parser = new DOMParser();
  const doc = parser.parseFromString(text, 'application/xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new Error('Struktur XML tidak valid. Periksa tag pembuka dan penutup pada file XML.');
  }

  const root = doc.documentElement;
  const children = Array.from(root.children);
  if (children.length === 0) {
    return {
      fileName: file.name,
      sheetName: 'XML',
      headers: [root.tagName],
      rows: [[root.textContent?.trim() || '']],
      sourceFormat: 'XML',
    };
  }

  const keySet = new Set<string>();
  children.forEach((el) => {
    if (el.children.length > 0) {
      Array.from(el.children).forEach((sub) => keySet.add(sub.tagName));
    } else {
      keySet.add(el.tagName);
    }
  });

  const headers = Array.from(keySet);
  const rows = children.map((el) => {
    if (el.children.length === 0) {
      return headers.map((h) => (h === el.tagName ? el.textContent?.trim() || '' : ''));
    }
    return headers.map((h) => el.querySelector(h)?.textContent?.trim() || '');
  });

  return {
    fileName: file.name,
    sheetName: 'XML',
    headers,
    rows,
    sourceFormat: 'XML',
  };
}

/**
 * Mengekstrak tabel pertama (atau paragraf jika tanpa tabel) dari string HTML.
 */
export function extractTableFromHtmlString(
  htmlString: string,
  fileName: string,
  sourceFormat: string
): SpreadsheetTableData {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlString, 'text/html');
  const tables = Array.from(doc.querySelectorAll('table'));

  if (tables.length > 0) {
    const firstTable = tables[0];
    const matrix: string[][] = Array.from(firstTable.querySelectorAll('tr')).map((tr) =>
      Array.from(tr.querySelectorAll('th, td')).map((cell) => cell.textContent?.trim() || '')
    );
    const { headers, rows } = normalizeMatrix(matrix);
    return {
      fileName,
      sheetName: 'Tabel 1',
      headers,
      rows,
      sourceFormat,
      warnings:
        tables.length > 1
          ? [`Ditemukan ${tables.length} tabel. Menampilkan tabel pertama.`]
          : undefined,
    };
  }

  // Fallback jika HTML/DOCX tidak memiliki elemen <table>
  const lines = (doc.body.textContent || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return {
    fileName,
    sheetName: 'Dokumen',
    headers: ['Teks Terstruktur'],
    rows: lines.map((l) => [l]),
    sourceFormat,
    warnings: [
      'Tidak ditemukan elemen tabel HTML/Word eksplisit; teks diekstrak per baris agar tetap bisa diedit.',
    ],
  };
}

/**
 * Mem-parse file HTML.
 */
export async function parseHtmlFile(file: File): Promise<SpreadsheetTableData> {
  const text = await file.text();
  return extractTableFromHtmlString(text, file.name, 'HTML');
}

/**
 * Mem-parse file Word (.docx) menggunakan Mammoth di browser.
 */
export async function parseDocxFile(file: File): Promise<SpreadsheetTableData> {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer });
  const data = extractTableFromHtmlString(result.value, file.name, 'DOCX');
  if (result.messages.length > 0) {
    data.warnings = [
      ...(data.warnings || []),
      'Sebagian gaya atau elemen kompleks DOCX mungkin disederhanakan saat ekstraksi lokal.',
    ];
  }
  return data;
}
