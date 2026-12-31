import { Timestamp } from 'firebase/firestore';

/**
 * Profil pengguna yang disimpan di users/{uid}
 */
export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

/**
 * Item tautan spreadsheet di users/{uid}/spreadsheets/{spreadsheetId}
 */
export interface SpreadsheetItem {
  id?: string;
  name: string;
  url: string;
  description: string;
  category: string;
  folderId: string | null;
  tags: string[];
  isFavorite: boolean;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
  lastOpenedAt?: Timestamp | Date | string | null;
}

/**
 * Folder pengelompokan di users/{uid}/folders/{folderId}
 */
export interface FolderItem {
  id?: string;
  name: string;
  description: string;
  color: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

/**
 * Catatan riwayat aktivitas di users/{uid}/history/{historyId}
 */
export interface HistoryItem {
  id?: string;
  action: string;
  fileName: string;
  fileType: string;
  createdAt?: Timestamp | Date | string;
  status: 'success' | 'error' | 'pending';
}

/**
 * Referensi favorit di users/{uid}/favorites/{favoriteId}
 */
export interface FavoriteItem {
  id?: string;
  spreadsheetId: string;
  name: string;
  createdAt?: Timestamp | Date | string;
}

export interface MergeRange {
  s: { r: number; c: number };
  e: { r: number; c: number };
}

export interface CellBorderSide {
  style: string;
  color?: string;
}

export interface CellBorders {
  top?: CellBorderSide;
  right?: CellBorderSide;
  bottom?: CellBorderSide;
  left?: CellBorderSide;
}

export interface CellStyleInfo {
  bg?: string;
  fg?: string;
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
  borders?: CellBorders;
}

export interface SheetTabContent {
  headers: string[];
  rows: string[][];
  merges?: MergeRange[];
  cellStyles?: Record<string, CellStyleInfo>;
  isRawGrid?: boolean;
}

/**
 * Representasi tabel spreadsheet di memori browser untuk Import, Smart Preview, Export, & Image Studio
 */
export interface SpreadsheetTableData {
  fileName: string;
  sheetName: string;
  sheets?: Record<string, SheetTabContent>;
  headers: string[];
  rows: string[][];
  merges?: MergeRange[];
  cellStyles?: Record<string, CellStyleInfo>;
  isRawGrid?: boolean;
  sourceFormat: string;
  ocrConfidence?: number;
  warnings?: string[];
}

export type ThemeMode = 'light' | 'dark';
export type ExportDefaultFormat = 'xlsx' | 'csv' | 'pdf' | 'json' | 'png';

export interface AppSettings {
  theme: ThemeMode;
  language: 'id' | 'en';
  defaultExportFormat: ExportDefaultFormat;
  compactTable: boolean;
}
