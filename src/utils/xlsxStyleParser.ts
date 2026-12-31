import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import type { CellBorderSide, CellBorders, CellStyleInfo } from '../types/models';

const DEFAULT_THEME_COLORS = [
  '#FFFFFF', // 0 lt1
  '#000000', // 1 dk1
  '#E7E6E6', // 2 lt2
  '#44546A', // 3 dk2
  '#4472C4', // 4 accent1
  '#ED7D31', // 5 accent2
  '#A5A5A5', // 6 accent3
  '#FFC000', // 7 accent4
  '#5B9BD5', // 8 accent5
  '#70AD47', // 9 accent6
];

function applyTint(hex: string, tintStr: string | null): string {
  if (!tintStr) return hex;
  const tint = parseFloat(tintStr);
  if (Number.isNaN(tint) || tint === 0) return hex;

  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);

  const adjust = (c: number) => {
    const val = tint < 0 ? c * (1 + tint) : c + (255 - c) * tint;
    return Math.max(0, Math.min(255, Math.round(val)));
  };

  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(adjust(r))}${toHex(adjust(g))}${toHex(adjust(b))}`;
}

function parseColorElement(
  el: Element | null | undefined,
  themeColors: string[]
): string | undefined {
  if (!el) return undefined;
  const rgb = el.getAttribute('rgb');
  if (rgb) {
    const hex = rgb.length === 8 ? `#${rgb.slice(2)}` : `#${rgb}`;
    return hex.toUpperCase();
  }
  const themeAttr = el.getAttribute('theme');
  if (themeAttr !== null) {
    const idx = parseInt(themeAttr, 10);
    const base = themeColors[idx];
    if (base) {
      return applyTint(base, el.getAttribute('tint')).toUpperCase();
    }
  }
  return undefined;
}

/**
 * Mengekstrak warna background, warna teks, bold, dan alignment tiap sel dari file .xlsx
 * menggunakan JSZip + DOMParser agar bentuk visual mendekati tampilan riil Excel/Google Sheets.
 */
export async function extractXlsxStylesBySheet(
  buffer: ArrayBuffer,
  workbook: XLSX.WorkBook
): Promise<Record<string, Record<string, CellStyleInfo>>> {
  const result: Record<string, Record<string, CellStyleInfo>> = {};

  try {
    const zip = await JSZip.loadAsync(buffer);
    const parser = new DOMParser();

    // 1. Baca theme colors jika tersedia
    const themeColors = [...DEFAULT_THEME_COLORS];
    const themeFile = zip.file('xl/theme/theme1.xml');
    if (themeFile) {
      const themeDoc = parser.parseFromString(await themeFile.async('text'), 'application/xml');
      const clrScheme = themeDoc.querySelector('clrScheme');
      if (clrScheme) {
        const order = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'];
        order.forEach((tag, idx) => {
          const node = clrScheme.getElementsByTagName(`a:${tag}`)[0] || clrScheme.querySelector(tag);
          const srgb = node?.getElementsByTagName('a:srgbClr')[0] || node?.querySelector('srgbClr');
          const sysClr = node?.getElementsByTagName('a:sysClr')[0] || node?.querySelector('sysClr');
          const val = srgb?.getAttribute('val') || sysClr?.getAttribute('lastClr');
          if (val && val.length === 6) {
            themeColors[idx] = `#${val}`;
          }
        });
      }
    }

    // 2. Baca styles.xml
    const stylesFile = zip.file('xl/styles.xml');
    if (!stylesFile) return result;
    const stylesDoc = parser.parseFromString(await stylesFile.async('text'), 'application/xml');

    const fills: (string | undefined)[] = [];
    stylesDoc.querySelectorAll('fills > fill').forEach((fillEl) => {
      const pattern = fillEl.querySelector('patternFill');
      const patternType = pattern?.getAttribute('patternType');
      if (!pattern || patternType === 'none' || patternType === 'gray125') {
        fills.push(undefined);
      } else {
        const fg = parseColorElement(pattern.querySelector('fgColor'), themeColors);
        fills.push(fg);
      }
    });

    const fonts: { color?: string; bold?: boolean }[] = [];
    stylesDoc.querySelectorAll('fonts > font').forEach((fontEl) => {
      const bold = Boolean(fontEl.querySelector('b'));
      const color = parseColorElement(fontEl.querySelector('color'), themeColors);
      fonts.push({ color, bold });
    });

    const bordersList: (CellBorders | undefined)[] = [];
    stylesDoc.querySelectorAll('borders > border').forEach((borderEl) => {
      const parseSide = (tag: string): CellBorderSide | undefined => {
        const sideEl = borderEl.querySelector(tag);
        const st = sideEl?.getAttribute('style');
        if (!st || st === 'none') return undefined;
        const col = parseColorElement(sideEl?.querySelector('color'), themeColors);
        return { style: st, color: col };
      };
      const b: CellBorders = {
        top: parseSide('top'),
        right: parseSide('right'),
        bottom: parseSide('bottom'),
        left: parseSide('left'),
      };
      bordersList.push(b.top || b.right || b.bottom || b.left ? b : undefined);
    });

    const cellXfs: CellStyleInfo[] = [];
    stylesDoc.querySelectorAll('cellXfs > xf').forEach((xfEl) => {
      const fillId = parseInt(xfEl.getAttribute('fillId') || '0', 10);
      const fontId = parseInt(xfEl.getAttribute('fontId') || '0', 10);
      const borderId = parseInt(xfEl.getAttribute('borderId') || '0', 10);
      const alignment = xfEl.querySelector('alignment');
      const horiz = alignment?.getAttribute('horizontal') as
        | 'left'
        | 'center'
        | 'right'
        | null;

      const bg = fills[fillId];
      const fnt = fonts[fontId];
      const borders = bordersList[borderId];
      cellXfs.push({
        bg: bg && bg !== '#FFFFFF' ? bg : undefined,
        fg: fnt?.color,
        bold: fnt?.bold || undefined,
        align: horiz === 'center' || horiz === 'right' || horiz === 'left' ? horiz : undefined,
        borders,
      });
    });

    // 3. Petakan nama sheet -> path file XML worksheet
    const wbFile = zip.file('xl/workbook.xml');
    const relsFile = zip.file('xl/_rels/workbook.xml.rels');
    const sheetPathMap: Record<string, string> = {};

    if (wbFile && relsFile) {
      const wbDoc = parser.parseFromString(await wbFile.async('text'), 'application/xml');
      const relsDoc = parser.parseFromString(await relsFile.async('text'), 'application/xml');

      const relMap: Record<string, string> = {};
      relsDoc.querySelectorAll('Relationship').forEach((rel) => {
        const id = rel.getAttribute('Id');
        const target = rel.getAttribute('Target');
        if (id && target) {
          relMap[id] = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
        }
      });

      wbDoc.querySelectorAll('sheets > sheet').forEach((sh) => {
        const name = sh.getAttribute('name');
        const rId = sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
        if (name && rId && relMap[rId]) {
          sheetPathMap[name] = relMap[rId];
        }
      });
    }

    // 4. Ekstrak style per sel untuk setiap sheet
    for (let i = 0; i < workbook.SheetNames.length; i++) {
      const sName = workbook.SheetNames[i];
      const sheetObj = workbook.Sheets[sName];
      const ref = sheetObj?.['!ref'];
      if (!ref) continue;
      const range = XLSX.utils.decode_range(ref);

      const xmlPath = sheetPathMap[sName] || `xl/worksheets/sheet${i + 1}.xml`;
      const sheetXmlFile = zip.file(xmlPath);
      if (!sheetXmlFile) continue;

      const sheetDoc = parser.parseFromString(await sheetXmlFile.async('text'), 'application/xml');
      const styleMap: Record<string, CellStyleInfo> = {};

      sheetDoc.querySelectorAll('sheetData > row > c').forEach((cEl) => {
        const sAttr = cEl.getAttribute('s');
        const rAttr = cEl.getAttribute('r');
        if (!sAttr || !rAttr) return;
        const xfIdx = parseInt(sAttr, 10);
        const style = cellXfs[xfIdx];
        if (!style || (!style.bg && !style.fg && !style.bold && !style.align && !style.borders)) return;

        const addr = XLSX.utils.decode_cell(rAttr);
        const relR = addr.r - range.s.r;
        const relC = addr.c - range.s.c;
        if (relR >= 0 && relC >= 0) {
          styleMap[`${relR}:${relC}`] = style;
        }
      });

      result[sName] = styleMap;
    }
  } catch (err) {
    console.warn('[SHEEV] Gagal membaca style XLSX, menggunakan mode standar:', err);
  }

  return result;
}
