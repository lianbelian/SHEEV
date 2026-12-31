import * as XLSX from 'xlsx';
import type { SheetTabContent, SpreadsheetTableData } from '../types/models';
import {
  extractRawSheetContent,
  extractTableFromHtmlString,
  normalizeMatrix,
  parseJsonFile,
  parseSpreadsheetBinary,
  parseTextOrCsv,
  parseXmlFile,
} from './tableParser';
import { extractXlsxStylesBySheet } from './xlsxStyleParser';

/**
 * Mengekstrak ID dan GID dari URL Google Sheets.
 */
function parseGoogleSheetsUrl(rawUrl: string): { sheetId: string; gid?: string } | null {
  const match = rawUrl.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) return null;
  const gidMatch = rawUrl.match(/[?#&]gid=([0-9]+)/);
  return {
    sheetId: match[1],
    gid: gidMatch ? gidMatch[1] : undefined,
  };
}

/**
 * Mengambil dan mem-parse data tabel dari tautan URL (Google Sheets publik multi-tab atau URL file langsung).
 */
export async function importTableFromUrl(
  rawUrl: string,
  customName?: string
): Promise<SpreadsheetTableData> {
  const trimmed = rawUrl.trim();
  if (!trimmed || !/^https?:\/\/.+/i.test(trimmed)) {
    throw new Error('Masukkan tautan URL yang valid (diawali http:// atau https://).');
  }

  if (
    trimmed.includes('onedrive.live.com') ||
    trimmed.includes('sharepoint.com') ||
    trimmed.includes('office.com')
  ) {
    throw new Error(
      'Tautan Microsoft Excel Online / SharePoint tidak mengizinkan pengambilan data langsung oleh browser tanpa login Microsoft. Unduh file sebagai .xlsx lalu impor melalui Import Engine.'
    );
  }

  const gsheet = parseGoogleSheetsUrl(trimmed);
  if (gsheet) {
    // 1. Coba unduh sebagai XLSX agar SEMUA tab/page di dalam link Google Sheets terdeteksi
    const exportXlsxUrl = `https://docs.google.com/spreadsheets/d/${gsheet.sheetId}/export?format=xlsx`;
    try {
      const xlsxRes = await fetch(exportXlsxUrl);
      const cType = xlsxRes.headers.get('content-type') || '';
      if (
        xlsxRes.ok &&
        !cType.includes('text/html')
      ) {
        const buffer = await xlsxRes.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        if (workbook.SheetNames.length > 0) {
          const stylesBySheet = await extractXlsxStylesBySheet(buffer, workbook);
          const sheetsMap: Record<string, SheetTabContent> = {};
          for (const sName of workbook.SheetNames) {
            sheetsMap[sName] = extractRawSheetContent(
              workbook.Sheets[sName],
              stylesBySheet[sName]
            );
          }
          const firstSheet = workbook.SheetNames[0];
          const primary = sheetsMap[firstSheet];
          return {
            fileName: customName ? `${customName}.xlsx` : 'google-sheet.xlsx',
            sheetName: firstSheet,
            sheets: sheetsMap,
            headers: primary.headers,
            rows: primary.rows,
            merges: primary.merges,
            cellStyles: primary.cellStyles,
            isRawGrid: true,
            sourceFormat: 'GOOGLE SHEETS',
          };
        }
      }
    } catch {
      // Fallback ke CSV jika endpoint XLSX diblokir
    }

    // 2. Fallback: ambil tab aktif via CSV
    const gidParam = gsheet.gid ? `&gid=${gsheet.gid}` : '';
    const exportCsvUrl = `https://docs.google.com/spreadsheets/d/${gsheet.sheetId}/gviz/tq?tqx=out:csv${gidParam}`;

    let response: Response;
    try {
      response = await fetch(exportCsvUrl);
    } catch {
      throw new Error(
        'Gagal terhubung ke Google Sheets. Pastikan koneksi internet aktif dan spreadsheet memiliki izin akses "Siapa saja yang memiliki link dapat melihat" (Anyone with the link can view).'
      );
    }

    if (!response.ok) {
      throw new Error(
        'Google Sheets menolak akses (kemungkinan file bersifat privat). Ubah izin berbagi ke "Anyone with the link (Viewer)" atau unduh filenya secara manual.'
      );
    }

    const contentType = response.headers.get('content-type') || '';
    const text = await response.text();
    if (contentType.includes('text/html') || text.trim().startsWith('<!DOCTYPE html')) {
      throw new Error(
        'Spreadsheet Google Sheets ini bersifat privat (meminta login Google). Aktifkan akses publik "Anyone with the link can view" terlebih dahulu.'
      );
    }

    const file = new File([text], `${customName || 'google-sheet'}.csv`, {
      type: 'text/csv',
    });
    const parsed = await parseTextOrCsv(file);
    return {
      ...parsed,
      fileName: customName ? `${customName}.csv` : 'google-sheet.csv',
      sheets: { [parsed.sheetName]: { headers: parsed.headers, rows: parsed.rows } },
      sourceFormat: 'GOOGLE SHEETS',
    };
  }

  // URL file langsung (.csv, .xlsx, .json, .txt, .xml, .html)
  let response: Response;
  try {
    response = await fetch(trimmed);
  } catch {
    throw new Error(
      'Tidak dapat mengambil file dari URL tersebut (diblokir CORS oleh server tujuan atau jaringan bermasalah). Unduh file tersebut lalu unggah lewat Import Engine.'
    );
  }

  if (!response.ok) {
    throw new Error(`Gagal mengunduh data dari URL (HTTP ${response.status}).`);
  }

  const cleanPath = trimmed.split('?')[0].split('#')[0];
  const ext = cleanPath.split('.').pop()?.toLowerCase() || '';
  const fileName = customName || cleanPath.split('/').pop() || 'link-data';

  if (ext === 'xlsx' || ext === 'xls' || ext === 'ods') {
    const blob = await response.blob();
    const file = new File([blob], fileName);
    return parseSpreadsheetBinary(file);
  }

  const text = await response.text();
  if (ext === 'json') {
    return parseJsonFile(new File([text], `${fileName}.json`));
  }
  if (ext === 'xml') {
    return parseXmlFile(new File([text], `${fileName}.xml`));
  }
  if (ext === 'html' || ext === 'htm') {
    return extractTableFromHtmlString(text, fileName, 'HTML URL');
  }

  const blob = new Blob([text], { type: 'text/plain' });
  const parsed = await parseTextOrCsv(new File([blob], `${fileName}.csv`));
  if (parsed.rows.length === 0 && parsed.headers.length <= 1) {
    const wb = XLSX.read(text, { type: 'string' });
    const first = wb.SheetNames[0];
    if (first) {
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[first], {
        header: 1,
        defval: '',
      });
      const norm = normalizeMatrix(matrix);
      return {
        fileName,
        sheetName: first,
        headers: norm.headers,
        rows: norm.rows,
        sourceFormat: 'URL',
      };
    }
  }
  return { ...parsed, sourceFormat: 'URL' };
}
