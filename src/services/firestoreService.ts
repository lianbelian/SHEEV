import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  getDocs,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase/firebase';
import type {
  FavoriteItem,
  FolderItem,
  HistoryItem,
  SpreadsheetItem,
} from '../types/models';

/**
 * Mengubah error Firestore menjadi pesan Bahasa Indonesia yang jelas.
 */
export function mapFirestoreError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  const code = (error as { code?: string } | null)?.code || '';
  if (code === 'permission-denied' || msg.toLowerCase().includes('insufficient permissions')) {
    return 'Izin akses Cloud Firestore ditolak (Missing or insufficient permissions). Pastikan isi file firestore.rules sudah dipublikasikan (Publish) di Firebase Console → Firestore Database → Rules.';
  }
  if (code === 'unavailable') {
    return 'Layanan Cloud Firestore sedang tidak terjangkau. Periksa koneksi internet Anda.';
  }
  return msg || 'Terjadi kesalahan saat mengakses database.';
}

// ============================================================================
// HISTORY
// ============================================================================

export async function logHistory(
  uid: string,
  payload: Omit<HistoryItem, 'id' | 'createdAt'>
): Promise<void> {
  const colRef = collection(db, 'users', uid, 'history');
  await addDoc(colRef, {
    ...payload,
    createdAt: serverTimestamp(),
  });
}

export function subscribeHistory(
  uid: string,
  callback: (items: HistoryItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'users', uid, 'history'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<HistoryItem, 'id'>),
      }));
      callback(items);
    },
    (err) => onError?.(err)
  );
}

export async function deleteHistoryItem(uid: string, historyId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'history', historyId));
}

// ============================================================================
// SPREADSHEETS
// ============================================================================

export function subscribeSpreadsheets(
  uid: string,
  callback: (items: SpreadsheetItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'users', uid, 'spreadsheets'),
    orderBy('updatedAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SpreadsheetItem, 'id'>),
      }));
      callback(items);
    },
    (err) => onError?.(err)
  );
}

export async function addSpreadsheet(
  uid: string,
  data: Omit<SpreadsheetItem, 'id' | 'createdAt' | 'updatedAt' | 'lastOpenedAt'>
): Promise<string> {
  const colRef = collection(db, 'users', uid, 'spreadsheets');
  const docRef = await addDoc(colRef, {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastOpenedAt: null,
  });

  if (data.isFavorite) {
    await setDoc(doc(db, 'users', uid, 'favorites', docRef.id), {
      spreadsheetId: docRef.id,
      name: data.name,
      createdAt: serverTimestamp(),
    });
  }

  await logHistory(uid, {
    action: 'Tambah Spreadsheet',
    fileName: data.name,
    fileType: 'LINK',
    status: 'success',
  });

  return docRef.id;
}

export async function updateSpreadsheet(
  uid: string,
  spreadsheetId: string,
  data: Partial<Omit<SpreadsheetItem, 'id' | 'createdAt'>>
): Promise<void> {
  const ref = doc(db, 'users', uid, 'spreadsheets', spreadsheetId);
  await updateDoc(ref, {
    ...data,
    updatedAt: serverTimestamp(),
  });

  if (typeof data.isFavorite === 'boolean') {
    const favRef = doc(db, 'users', uid, 'favorites', spreadsheetId);
    if (data.isFavorite) {
      await setDoc(favRef, {
        spreadsheetId,
        name: data.name || 'Spreadsheet',
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(favRef);
    }
  }
}

export async function deleteSpreadsheet(
  uid: string,
  spreadsheetId: string,
  name: string
): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'spreadsheets', spreadsheetId));
  await deleteDoc(doc(db, 'users', uid, 'favorites', spreadsheetId));
  await logHistory(uid, {
    action: 'Hapus Spreadsheet',
    fileName: name,
    fileType: 'LINK',
    status: 'success',
  });
}

export async function markSpreadsheetOpened(
  uid: string,
  spreadsheetId: string,
  name: string
): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'spreadsheets', spreadsheetId), {
    lastOpenedAt: serverTimestamp(),
  });
  await logHistory(uid, {
    action: 'Buka Spreadsheet',
    fileName: name,
    fileType: 'LINK',
    status: 'success',
  });
}

export async function toggleFavoriteSpreadsheet(
  uid: string,
  item: SpreadsheetItem
): Promise<void> {
  if (!item.id) return;
  const nextFav = !item.isFavorite;
  await updateDoc(doc(db, 'users', uid, 'spreadsheets', item.id), {
    isFavorite: nextFav,
    updatedAt: serverTimestamp(),
  });

  const favRef = doc(db, 'users', uid, 'favorites', item.id);
  if (nextFav) {
    await setDoc(favRef, {
      spreadsheetId: item.id,
      name: item.name,
      createdAt: serverTimestamp(),
    });
  } else {
    await deleteDoc(favRef);
  }
}

// ============================================================================
// FAVORITES
// ============================================================================

export function subscribeFavorites(
  uid: string,
  callback: (items: FavoriteItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'users', uid, 'favorites'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FavoriteItem, 'id'>),
      }));
      callback(items);
    },
    (err) => onError?.(err)
  );
}

// ============================================================================
// FOLDERS
// ============================================================================

export function subscribeFolders(
  uid: string,
  callback: (items: FolderItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'users', uid, 'folders'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FolderItem, 'id'>),
      }));
      callback(items);
    },
    (err) => onError?.(err)
  );
}

export async function addFolder(
  uid: string,
  data: Omit<FolderItem, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const ref = await addDoc(collection(db, 'users', uid, 'folders'), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await logHistory(uid, {
    action: 'Buat Folder',
    fileName: data.name,
    fileType: 'FOLDER',
    status: 'success',
  });
  return ref.id;
}

export async function updateFolder(
  uid: string,
  folderId: string,
  data: Partial<Omit<FolderItem, 'id' | 'createdAt'>>
): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'folders', folderId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
  await logHistory(uid, {
    action: 'Ubah Folder',
    fileName: data.name || folderId,
    fileType: 'FOLDER',
    status: 'success',
  });
}

/**
 * Menghapus folder dengan aman: memindahkan semua spreadsheet di dalamnya ke "Tanpa Folder" (folderId: null)
 * sehingga spreadsheet pengguna tidak pernah hilang secara tidak sengaja.
 */
export async function deleteFolderSafely(
  uid: string,
  folderId: string,
  folderName: string
): Promise<void> {
  const batch = writeBatch(db);
  const sheetsQuery = query(
    collection(db, 'users', uid, 'spreadsheets'),
    where('folderId', '==', folderId)
  );
  const snap = await getDocs(sheetsQuery);
  snap.docs.forEach((d) => {
    batch.update(d.ref, { folderId: null, updatedAt: serverTimestamp() });
  });
  batch.delete(doc(db, 'users', uid, 'folders', folderId));
  await batch.commit();

  await logHistory(uid, {
    action: 'Hapus Folder',
    fileName: folderName,
    fileType: 'FOLDER',
    status: 'success',
  });
}
