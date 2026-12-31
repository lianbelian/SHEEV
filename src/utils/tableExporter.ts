import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { CellStyleInfo, MergeRange, SheetTabContent, SpreadsheetTableData } from '../types/models';

export type ExportFormat =
  | 'xlsx'
  | 'csv'
  | 'ods'
  | 'pdf'
  | 'txt'
  | 'html'
  | 'json'
  | 'xml'
  | 'png'
  | 'jpg'
  | 'webp';

export type MultiTabMode = 'merged' | 'split';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function baseName(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, '') || 'sheev-export';
}

function sanitizeFilePart(str: string): string {
  return str.replace(/[\\/:*?"<>|]/g, '_').trim() || 'tab';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface ImageExportOptions {
  format: 'png' | 'jpg' | 'webp';
  quality: number;
  orientation: 'portrait' | 'landscape';
  backgroundColor: string;
  showGridlines: boolean;
  showRowColHeaders: boolean;
  useCellColors: boolean;
  fontFamily: string;
  colWidth: number; // 0 = auto-fit isi teks (default 0 untuk bentuk riil)
  rowHeight: number;
  padding: number;
  margin: number;
  watermark: string;
  showBrandLogo: boolean;
  rowStart?: number;
  rowEnd?: number;
  colStart?: number;
  colEnd?: number;
}

interface SheetRenderBlock {
  sheetName: string;
  headers: string[];
  rows: string[][];
  merges: MergeRange[];
  cellStyles: Record<string, CellStyleInfo>;
  isRawGrid: boolean;
}

function resolveSelectedSheets(
  table: SpreadsheetTableData,
  selectedSheetNames?: string[]
): SheetRenderBlock[] {
  const list: SheetRenderBlock[] = [];
  if (table.sheets && selectedSheetNames && selectedSheetNames.length > 0) {
    for (const sName of selectedSheetNames) {
      const found: SheetTabContent | undefined = table.sheets[sName];
      if (found) {
        list.push({
          sheetName: sName,
          headers: found.headers,
          rows: found.rows,
          merges: found.merges || [],
          cellStyles: found.cellStyles || {},
          isRawGrid: Boolean(found.isRawGrid ?? table.isRawGrid),
        });
      }
    }
  }
  if (list.length === 0) {
    list.push({
      sheetName: table.sheetName || 'Sheet1',
      headers: table.headers,
      rows: table.rows,
      merges: table.merges || [],
      cellStyles: table.cellStyles || {},
      isRawGrid: Boolean(table.isRawGrid),
    });
  }
  return list;
}

/**
 * Membungkus teks panjang menjadi beberapa baris sesuai lebar maksimum sel.
 */
function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [''];
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(' ');
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    lines.push(current);
  }
  return lines;
}

/**
 * Menghitung dimensi layout (lebar kolom auto-fit & tinggi baris dinamis) agar mirip spreadsheet riil.
 */
function computeSheetLayout(
  ctx: CanvasRenderingContext2D,
  block: SheetRenderBlock,
  opts: ImageExportOptions
) {
  const cStart = Math.max(0, (opts.colStart ?? 1) - 1);
  const cEnd = Math.min(block.headers.length, opts.colEnd ?? block.headers.length);
  const rStart = Math.max(0, (opts.rowStart ?? 1) - 1);
  const rEnd = Math.min(block.rows.length, opts.rowEnd ?? block.rows.length);

  const headers = block.headers.slice(cStart, cEnd);
  const rows = block.rows.slice(rStart, rEnd).map((r) => r.slice(cStart, cEnd));
  const colsCount = Math.max(headers.length, 1);

  const showHeadersBar = block.isRawGrid ? opts.showRowColHeaders : true;
  const rowNumColWidth = block.isRawGrid && opts.showRowColHeaders ? 46 : 0;

  // Hitung lebar tiap kolom berdasarkan teks terpanjang (jika opts.colWidth <= 0 pakai auto-fit)
  ctx.font = `400 12px ${opts.fontFamily}`;
  const colWidths = Array.from({ length: colsCount }, (_, cIdx) => {
    if (opts.colWidth > 0) return opts.colWidth;
    let maxW = Math.max(ctx.measureText(headers[cIdx] || '').width + opts.padding * 2, 76);
    rows.forEach((row, rIdx) => {
      // Abaikan lebar sel yang menjadi bagian awal merge horizontal agar tidak melebarkan 1 kolom saja
      const isMergedStart = block.merges.some(
        (m) => m.s.r === rIdx + rStart && m.s.c === cIdx + cStart && m.e.c > m.s.c
      );
      if (isMergedStart) return;
      const w = ctx.measureText(row[cIdx] ?? '').width + opts.padding * 2 + 6;
      if (w > maxW) maxW = w;
    });
    return Math.min(Math.ceil(maxW), 400);
  });

  // Hitung tinggi tiap baris (mendukung wrap teks)
  const lineHeight = 17;
  const rowHeights = rows.map((row) => {
    let maxLines = 1;
    row.forEach((cell, cIdx) => {
      const availW = Math.max(colWidths[cIdx] - opts.padding * 2, 30);
      const lines = wrapTextLines(ctx, cell ?? '', availW);
      if (lines.length > maxLines) maxLines = lines.length;
    });
    return Math.max(opts.rowHeight, maxLines * lineHeight + 12);
  });

  const headerRowHeight = showHeadersBar
    ? block.isRawGrid
      ? 28
      : Math.max(opts.rowHeight, 34)
    : 0;
  const tableWidth = rowNumColWidth + colWidths.reduce((a, b) => a + b, 0);
  const tableHeight = headerRowHeight + rowHeights.reduce((a, b) => a + b, 0);

  return {
    headers,
    rows,
    cStart,
    rStart,
    showHeadersBar,
    rowNumColWidth,
    colWidths,
    rowHeights,
    headerRowHeight,
    tableWidth,
    tableHeight,
  };
}

/**
 * Merender satu atau beberapa tab spreadsheet (mode Digabung memanjang ke bawah dengan spasi) ke HTMLCanvasElement.
 */
export function renderTableToCanvas(
  table: SpreadsheetTableData,
  opts: ImageExportOptions,
  selectedSheetNames?: string[]
): HTMLCanvasElement {
  const blocks = resolveSelectedSheets(table, selectedSheetNames);
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) throw new Error('Browser tidak mendukung Canvas 2D.');

  const layouts = blocks.map((b) => ({
    block: b,
    layout: computeSheetLayout(mCtx, b, opts),
  }));

  const headerBarHeight = opts.showBrandLogo ? 46 : 0;
  const tabTitleHeight = blocks.length > 1 ? 34 : 0;
  const tabGap = 48; // Jarak spasi antar tab saat digabung memanjang ke bawah

  const maxTableWidth = Math.max(...layouts.map((l) => l.layout.tableWidth), 320);
  const totalTablesHeight = layouts.reduce((acc, l, idx) => {
    const gap = idx > 0 ? tabGap : 0;
    return acc + gap + tabTitleHeight + l.layout.tableHeight;
  }, 0);

  const canvasWidth = maxTableWidth + opts.margin * 2;
  const canvasHeight = totalTablesHeight + opts.margin * 2 + headerBarHeight;

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung Canvas 2D.');

  // Background
  ctx.fillStyle = opts.backgroundColor;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  if (opts.showBrandLogo) {
    ctx.fillStyle = '#065F46';
    ctx.font = `700 17px ${opts.fontFamily}`;
    ctx.fillText(`SHEEV • ${table.fileName}`, opts.margin, opts.margin + 20);
    ctx.fillStyle = '#64748B';
    ctx.font = `500 12px ${opts.fontFamily}`;
    ctx.fillText('Your Data, Your Format.', opts.margin, opts.margin + 37);
  }

  let cursorY = opts.margin + headerBarHeight;

  layouts.forEach(({ block, layout }, blockIdx) => {
    if (blockIdx > 0) {
      cursorY += tabGap;
    }

    if (blocks.length > 1) {
      ctx.fillStyle = '#065F46';
      ctx.font = `700 14px ${opts.fontFamily}`;
      ctx.textBaseline = 'middle';
      ctx.fillText(`Tab: ${block.sheetName}`, opts.margin, cursorY + tabTitleHeight / 2);
      cursorY += tabTitleHeight;
    }

    const startX = opts.margin;
    const startY = cursorY;

    // 1. Gambar Header Kolom (A, B, C... opsional jika isRawGrid, atau hijau SHEEV jika bukan)
    if (layout.showHeadersBar) {
      if (block.isRawGrid) {
        // Sudut kiri atas
        ctx.fillStyle = '#F1F5F9';
        ctx.fillRect(startX, startY, layout.rowNumColWidth, layout.headerRowHeight);
        if (opts.showGridlines) {
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 1;
          ctx.strokeRect(startX, startY, layout.rowNumColWidth, layout.headerRowHeight);
        }

        let colX = startX + layout.rowNumColWidth;
        layout.headers.forEach((h, cIdx) => {
          const w = layout.colWidths[cIdx];
          ctx.fillStyle = '#F1F5F9';
          ctx.fillRect(colX, startY, w, layout.headerRowHeight);
          if (opts.showGridlines) {
            ctx.strokeStyle = '#CBD5E1';
            ctx.strokeRect(colX, startY, w, layout.headerRowHeight);
          }
          ctx.fillStyle = '#475569';
          ctx.font = `600 12px ${opts.fontFamily}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(h, colX + w / 2, startY + layout.headerRowHeight / 2);
          colX += w;
        });
        ctx.textAlign = 'left';
      } else {
        let colX = startX;
        layout.headers.forEach((h, cIdx) => {
          const w = layout.colWidths[cIdx];
          ctx.fillStyle = '#10B981';
          ctx.fillRect(colX, startY, w, layout.headerRowHeight);
          if (opts.showGridlines) {
            ctx.strokeStyle = '#059669';
            ctx.strokeRect(colX, startY, w, layout.headerRowHeight);
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `700 12px ${opts.fontFamily}`;
          ctx.textBaseline = 'middle';
          ctx.fillText(h, colX + opts.padding, startY + layout.headerRowHeight / 2);
          colX += w;
        });
      }
    }

    // Precompute koordinat X tiap kolom & koordinat Y tiap baris
    const colOffsets: number[] = [];
    let accX = startX + layout.rowNumColWidth;
    layout.colWidths.forEach((w) => {
      colOffsets.push(accX);
      accX += w;
    });

    const rowOffsets: number[] = [];
    let accY = startY + layout.headerRowHeight;
    layout.rowHeights.forEach((h) => {
      rowOffsets.push(accY);
      accY += h;
    });

    // Helper cek apakah sel berada di dalam merge non-utama
    const findMerge = (rIdx: number, cIdx: number): MergeRange | undefined =>
      block.merges.find(
        (m) =>
          rIdx + layout.rStart >= m.s.r &&
          rIdx + layout.rStart <= m.e.r &&
          cIdx + layout.cStart >= m.s.c &&
          cIdx + layout.cStart <= m.e.c
      );

    // 2. Gambar Baris Data (persis grid spreadsheet riil)
    layout.rows.forEach((row, rIdx) => {
      const y = rowOffsets[rIdx];
      const rh = layout.rowHeights[rIdx];

      // Nomor baris di sisi kiri (opsional sesuai showRowColHeaders)
      if (block.isRawGrid && opts.showRowColHeaders) {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(startX, y, layout.rowNumColWidth, rh);
        if (opts.showGridlines) {
          ctx.strokeStyle = '#CBD5E1';
          ctx.strokeRect(startX, y, layout.rowNumColWidth, rh);
        }
        ctx.fillStyle = '#64748B';
        ctx.font = `500 11px ${opts.fontFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          String(rIdx + 1 + layout.rStart),
          startX + layout.rowNumColWidth / 2,
          y + rh / 2
        );
        ctx.textAlign = 'left';
      }

      layout.headers.forEach((_, cIdx) => {
        const merge = findMerge(rIdx, cIdx);
        // Jika ini sel anak dari merge (bukan pojok kiri-atas merge), lewati agar tidak menimpa border gabungan
        if (
          merge &&
          (rIdx + layout.rStart !== merge.s.r || cIdx + layout.cStart !== merge.s.c)
        ) {
          return;
        }

        const x = colOffsets[cIdx];
        let cellW = layout.colWidths[cIdx];
        let cellH = rh;

        if (merge) {
          const endC = Math.min(merge.e.c - layout.cStart, layout.headers.length - 1);
          const endR = Math.min(merge.e.r - layout.rStart, layout.rows.length - 1);
          cellW = 0;
          for (let ci = cIdx; ci <= endC; ci++) cellW += layout.colWidths[ci];
          cellH = 0;
          for (let ri = rIdx; ri <= endR; ri++) cellH += layout.rowHeights[ri];
        }

        const fullStyle = block.cellStyles[`${rIdx + layout.rStart}:${cIdx + layout.cStart}`];
        const cellStyle = opts.useCellColors ? fullStyle : undefined;

        ctx.fillStyle = cellStyle?.bg || '#FFFFFF';
        ctx.fillRect(x, y, cellW, cellH);

        if (opts.showGridlines) {
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, cellW, cellH);
        }

        // Selalu gambar border eksplisit dari spreadsheet asli (tidak ikut hilang meski showGridlines = false)
        const borders = fullStyle?.borders;
        if (borders) {
          const drawSide = (
            x1: number,
            y1: number,
            x2: number,
            y2: number,
            side?: { style: string; color?: string }
          ) => {
            if (!side) return;
            ctx.beginPath();
            ctx.strokeStyle = side.color || '#111827';
            ctx.lineWidth =
              side.style === 'thick' || side.style === 'double'
                ? 2.6
                : side.style === 'medium'
                ? 1.8
                : 1.1;
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          };
          drawSide(x, y, x + cellW, y, borders.top);
          drawSide(x + cellW, y, x + cellW, y + cellH, borders.right);
          drawSide(x, y + cellH, x + cellW, y + cellH, borders.bottom);
          drawSide(x, y, x, y + cellH, borders.left);
        }

        const val = row[cIdx] ?? '';
        if (val) {
          ctx.fillStyle = cellStyle?.fg || '#111827';
          ctx.font = `${cellStyle?.bold ? '700' : '400'} 12px ${opts.fontFamily}`;
          ctx.textBaseline = 'middle';
          const lines = wrapTextLines(ctx, val, Math.max(cellW - opts.padding * 2, 30));
          const totalTextH = lines.length * 17;
          const firstLineY = y + (cellH - totalTextH) / 2 + 8.5;
          const align = cellStyle?.align || 'left';
          ctx.textAlign = align;
          const textX =
            align === 'center'
              ? x + cellW / 2
              : align === 'right'
              ? x + cellW - opts.padding
              : x + opts.padding;
          lines.forEach((ln, lineIdx) => {
            ctx.fillText(ln, textX, firstLineY + lineIdx * 17);
          });
          ctx.textAlign = 'left';
        }
      });
    });

    cursorY += layout.tableHeight;
  });

  if (opts.watermark.trim()) {
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#065F46';
    ctx.font = `700 28px ${opts.fontFamily}`;
    ctx.translate(canvasWidth / 2, canvasHeight / 2);
    ctx.rotate(-Math.PI / 10);
    ctx.textAlign = 'center';
    ctx.fillText(opts.watermark.trim(), 0, 0);
    ctx.restore();
  }

  return canvas;
}

async function canvasToBlobAndDownload(
  canvas: HTMLCanvasElement,
  format: 'png' | 'jpg' | 'webp',
  quality: number,
  outName: string
): Promise<void> {
  const mime =
    format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
  await new Promise<void>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Gagal menghasilkan file gambar dari tabel.'));
          return;
        }
        triggerDownload(blob, outName);
        resolve();
      },
      mime,
      quality
    );
  });
}

function exportSingleBlockToFormat(
  tableName: string,
  block: SheetRenderBlock,
  format: ExportFormat,
  imageOptions?: Partial<ImageExportOptions>
): Promise<string> {
  const singleTable: SpreadsheetTableData = {
    fileName: tableName,
    sheetName: block.sheetName,
    headers: block.headers,
    rows: block.rows,
    merges: block.merges,
    cellStyles: block.cellStyles,
    isRawGrid: block.isRawGrid,
    sourceFormat: 'SHEET',
  };
  return exportMergedBlocks(tableName, [block], format, singleTable, imageOptions);
}

async function exportMergedBlocks(
  name: string,
  blocks: SheetRenderBlock[],
  format: ExportFormat,
  originalTable: SpreadsheetTableData,
  imageOptions?: Partial<ImageExportOptions>
): Promise<string> {
  if (format === 'xlsx' || format === 'ods') {
    const wb = XLSX.utils.book_new();
    if (blocks.length === 1) {
      const b = blocks[0];
      const ws = XLSX.utils.aoa_to_sheet(b.isRawGrid ? b.rows : [b.headers, ...b.rows]);
      if (b.merges.length > 0) ws['!merges'] = b.merges;
      XLSX.utils.book_append_sheet(wb, ws, b.sheetName.slice(0, 31) || 'Sheet1');
    } else {
      blocks.forEach((b, idx) => {
        const ws = XLSX.utils.aoa_to_sheet(b.isRawGrid ? b.rows : [b.headers, ...b.rows]);
        if (b.merges.length > 0) ws['!merges'] = b.merges;
        XLSX.utils.book_append_sheet(wb, ws, (b.sheetName || `Sheet${idx + 1}`).slice(0, 31));
      });
    }
    const outName = `${name}.${format}`;
    XLSX.writeFile(wb, outName, { bookType: format });
    return outName;
  }

  if (format === 'csv') {
    const parts = blocks.map((b) => {
      const dataRows = b.isRawGrid ? b.rows : [b.headers, ...b.rows];
      const ws = XLSX.utils.aoa_to_sheet(dataRows);
      const csvText = XLSX.utils.sheet_to_csv(ws);
      return blocks.length > 1 ? `--- ${b.sheetName} ---\n${csvText}` : csvText;
    });
    const outName = `${name}.csv`;
    triggerDownload(
      new Blob([parts.join('\n\n')], { type: 'text/csv;charset=utf-8' }),
      outName
    );
    return outName;
  }

  if (format === 'txt') {
    const parts = blocks.map((b) => {
      const dataRows = b.isRawGrid ? b.rows : [b.headers, ...b.rows];
      const body = dataRows.map((r) => r.join('\t')).join('\n');
      return blocks.length > 1 ? `=== ${b.sheetName} ===\n${body}` : body;
    });
    const outName = `${name}.txt`;
    triggerDownload(
      new Blob([parts.join('\n\n')], { type: 'text/plain;charset=utf-8' }),
      outName
    );
    return outName;
  }

  if (format === 'json') {
    const payload =
      blocks.length === 1
        ? (blocks[0].isRawGrid ? blocks[0].rows : blocks[0].rows.map((r) => {
            const obj: Record<string, string> = {};
            blocks[0].headers.forEach((h, i) => { obj[h] = r[i] ?? ''; });
            return obj;
          }))
        : Object.fromEntries(blocks.map((b) => [b.sheetName, b.rows]));
    const outName = `${name}.json`;
    triggerDownload(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }),
      outName
    );
    return outName;
  }

  if (format === 'xml') {
    const sheetsXml = blocks
      .map((b) => {
        const rowsXml = b.rows
          .map((row) => {
            const cols = b.headers
              .map((h, i) => {
                const safeTag = h.replace(/[^a-zA-Z0-9_]/g, '_') || `col_${i + 1}`;
                return `      <${safeTag}>${escapeXml(row[i] ?? '')}</${safeTag}>`;
              })
              .join('\n');
            return `    <row>\n${cols}\n    </row>`;
          })
          .join('\n');
        return `  <sheet name="${escapeXml(b.sheetName)}">\n${rowsXml}\n  </sheet>`;
      })
      .join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<workbook>\n${sheetsXml}\n</workbook>`;
    const outName = `${name}.xml`;
    triggerDownload(new Blob([xml], { type: 'application/xml;charset=utf-8' }), outName);
    return outName;
  }

  if (format === 'html') {
    const tablesHtml = blocks
      .map((b) => {
        const ths = b.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
        const trs = b.rows
          .map((r) => `<tr>${b.headers.map((_, i) => `<td>${escapeHtml(r[i] ?? '')}</td>`).join('')}</tr>`)
          .join('\n');
        return `<section style="margin-bottom:36px;"><h3>${escapeHtml(b.sheetName)}</h3><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></section>`;
      })
      .join('\n');
    const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(name)} — SHEEV Export</title>
<style>
  body { font-family: system-ui, sans-serif; padding: 24px; background: #F8FAFC; color: #111827; }
  table { border-collapse: collapse; width: 100%; background: #fff; }
  th, td { border: 1px solid #CBD5E1; padding: 8px 12px; text-align: left; font-size: 13px; }
  th { background: #F1F5F9; color: #475569; }
</style>
</head>
<body>
  <h2>${escapeHtml(originalTable.fileName)}</h2>
  ${tablesHtml}
</body>
</html>`;
    const outName = `${name}.html`;
    triggerDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), outName);
    return outName;
  }

  if (format === 'pdf') {
    const maxCols = Math.max(...blocks.map((s) => s.headers.length), 1);
    const doc = new jsPDF({
      orientation: maxCols > 5 ? 'landscape' : 'portrait',
    });
    blocks.forEach((s, idx) => {
      if (idx > 0) doc.addPage();
      doc.setFontSize(13);
      doc.setTextColor(6, 95, 70);
      doc.text(`SHEEV — ${originalTable.fileName} (${s.sheetName})`, 14, 16);
      autoTable(doc, {
        startY: 22,
        head: s.isRawGrid ? undefined : [s.headers],
        body: s.rows,
        headStyles: { fillColor: [16, 185, 129] },
        styles: { fontSize: 8 },
      });
    });
    const outName = `${name}.pdf`;
    doc.save(outName);
    return outName;
  }

  // PNG / JPG / WEBP (Digabung memanjang ke bawah dengan spasi antar tab)
  const defaultImgOpts: ImageExportOptions = {
    format,
    quality: 0.94,
    orientation: 'landscape',
    backgroundColor: '#FFFFFF',
    showGridlines: true,
    showRowColHeaders: true,
    useCellColors: true,
    fontFamily: 'Inter, system-ui, sans-serif',
    colWidth: 0, // Auto-fit agar tidak terpotong
    rowHeight: 30,
    padding: 10,
    margin: 24,
    watermark: '',
    showBrandLogo: true,
    ...imageOptions,
  };
  const canvas = renderTableToCanvas(
    originalTable,
    defaultImgOpts,
    blocks.map((b) => b.sheetName)
  );
  const outName = `${name}.${format}`;
  await canvasToBlobAndDownload(canvas, format, defaultImgOpts.quality, outName);
  return outName;
}

/**
 * Mengekspor data tabel ke format pilihan dengan dukungan penuh mode multi-tab:
 * - 'merged': semua tab digabung dalam 1 file (memanjang ke bawah dengan spasi antar tab).
 * - 'split': setiap tab yang dipilih diunduh sebagai file tersendiri.
 */
export async function exportTableData(
  table: SpreadsheetTableData,
  format: ExportFormat,
  imageOptions?: Partial<ImageExportOptions>,
  selectedSheetNames?: string[],
  multiTabMode: MultiTabMode = 'merged'
): Promise<string> {
  const name = baseName(table.fileName);
  const blocks = resolveSelectedSheets(table, selectedSheetNames);

  if (multiTabMode === 'split' && blocks.length > 1) {
    const exportedNames: string[] = [];
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const partName = `${name} - ${sanitizeFilePart(b.sheetName)}`;
      const out = await exportSingleBlockToFormat(partName, b, format, imageOptions);
      exportedNames.push(out);
      // Beri jeda singkat agar browser tidak memblokir multiple downloads
      if (i < blocks.length - 1) {
        await new Promise((r) => setTimeout(r, 250));
      }
    }
    return `${exportedNames.length} file (${exportedNames[0]}, ...)`;
  }

  return exportMergedBlocks(name, blocks, format, table, imageOptions);
}
