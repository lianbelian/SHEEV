import React, { useEffect, useState } from 'react';
import {
  FolderPlus,
  FolderKanban,
  Pencil,
  Trash2,
  ExternalLink,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import {
  addFolder,
  deleteFolderSafely,
  mapFirestoreError,
  subscribeFolders,
  subscribeSpreadsheets,
  updateFolder,
  updateSpreadsheet,
} from '../services/firestoreService';
import type { FolderItem, SpreadsheetItem } from '../types/models';

const FOLDER_COLORS = ['#10B981', '#065F46', '#0EA5E9', '#6366F1', '#F59E0B', '#EC4899'];

export const FoldersPage: React.FC = () => {
  const { user } = useAuth();
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [spreadsheets, setSpreadsheets] = useState<SpreadsheetItem[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FolderItem | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#10B981');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    const unsub1 = subscribeFolders(user.uid, setFolders, (err) =>
      setNotice({ type: 'error', text: mapFirestoreError(err) })
    );
    const unsub2 = subscribeSpreadsheets(user.uid, setSpreadsheets);
    return () => {
      unsub1();
      unsub2();
    };
  }, [user]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setColor('#10B981');
    setModalOpen(true);
  };

  const openEdit = (f: FolderItem) => {
    setEditing(f);
    setName(f.name);
    setDescription(f.description || '');
    setColor(f.color || '#10B981');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;
    try {
      setSaving(true);
      if (editing?.id) {
        await updateFolder(user.uid, editing.id, {
          name: name.trim(),
          description: description.trim(),
          color,
        });
        setNotice({ type: 'success', text: `Folder "${name.trim()}" diperbarui.` });
      } else {
        await addFolder(user.uid, {
          name: name.trim(),
          description: description.trim(),
          color,
        });
        setNotice({ type: 'success', text: `Folder "${name.trim()}" berhasil dibuat.` });
      }
      setModalOpen(false);
    } catch (err) {
      setNotice({ type: 'error', text: mapFirestoreError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (f: FolderItem) => {
    if (!user || !f.id) return;
    const countInside = spreadsheets.filter((s) => s.folderId === f.id).length;
    const ok = window.confirm(
      `Hapus folder "${f.name}"? ${
        countInside > 0
          ? `${countInside} spreadsheet di dalamnya TIDAK akan dihapus dan akan dipindahkan ke "Tanpa Folder".`
          : ''
      }`
    );
    if (!ok) return;
    try {
      await deleteFolderSafely(user.uid, f.id, f.name);
      if (selectedFolderId === f.id) setSelectedFolderId(null);
      setNotice({ type: 'success', text: `Folder "${f.name}" telah dihapus dengan aman.` });
    } catch (err) {
      setNotice({ type: 'error', text: mapFirestoreError(err) });
    }
  };

  const handleMoveSheet = async (sheet: SpreadsheetItem, nextFolderId: string) => {
    if (!user || !sheet.id) return;
    try {
      await updateSpreadsheet(user.uid, sheet.id, {
        folderId: nextFolderId || null,
      });
      setNotice({ type: 'success', text: `"${sheet.name}" berhasil dipindahkan.` });
    } catch (err) {
      setNotice({ type: 'error', text: mapFirestoreError(err) });
    }
  };

  const visibleSheets = spreadsheets.filter((s) =>
    selectedFolderId ? s.folderId === selectedFolderId : true
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Manajemen Folder</h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
            Kelompokkan spreadsheet berdasarkan proyek, divisi, atau kategori warna.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#15370D] hover:bg-[#234d19] text-[#FFF2B4] font-semibold text-sm cursor-pointer active:scale-95 transition-transform"
        >
          <FolderPlus className="w-4.5 h-4.5" />
          <span>Buat Folder</span>
        </button>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs sm:text-sm flex items-start gap-2.5 backdrop-blur-md ${
            notice.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-[#065F46] dark:text-emerald-200'
              : 'bg-rose-500/15 border-rose-500/30 text-rose-700 dark:text-rose-200'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4.5 h-4.5 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4.5 h-4.5 shrink-0 mt-0.5" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Grid Folder */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
        {folders.map((folder) => {
          const count = spreadsheets.filter((s) => s.folderId === folder.id).length;
          const isSelected = selectedFolderId === folder.id;
          return (
            <div
              key={folder.id}
              onClick={() => setSelectedFolderId(isSelected ? null : folder.id || null)}
              className={`glass-card rounded-2xl p-4 sm:p-5 transition-all cursor-pointer ${
                isSelected ? 'ring-2 ring-[#10B981]' : 'hover:border-[#10B981]/60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                    style={{ backgroundColor: folder.color || '#10B981' }}
                  >
                    <FolderKanban className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold truncate">{folder.name}</h3>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      {count} spreadsheet
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => openEdit(folder)}
                    className="p-1.5 rounded-lg text-[#64748B] dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(folder)}
                    className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {folder.description && (
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-3 line-clamp-2">
                  {folder.description}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Isi Folder / Pemindahan Spreadsheet */}
      <div className="glass-card rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-sm sm:text-base">
            {selectedFolderId
              ? `Isi Folder: ${folders.find((f) => f.id === selectedFolderId)?.name || ''}`
              : 'Semua Spreadsheet (Pindahkan Folder)'}
          </h2>
          {selectedFolderId && (
            <button
              type="button"
              onClick={() => setSelectedFolderId(null)}
              className="text-xs font-semibold text-[#10B981] cursor-pointer"
            >
              Tampilkan Semua
            </button>
          )}
        </div>

        {visibleSheets.length === 0 ? (
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 py-6 text-center">
            Tidak ada spreadsheet di folder ini.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/60 dark:divide-white/10">
            {visibleSheets.map((sheet) => (
              <div
                key={sheet.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{sheet.name}</p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">{sheet.url}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={sheet.folderId || ''}
                    onChange={(e) => handleMoveSheet(sheet, e.target.value)}
                    className="flex-1 sm:flex-none px-2.5 py-1.5 rounded-lg glass-input text-xs"
                  >
                    <option value="">Tanpa Folder</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                  <a
                    href={sheet.url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 rounded-lg text-[#065F46] dark:text-emerald-300 hover:bg-[#10B981]/15"
                    title="Buka link"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Buat/Edit Folder */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111827]/55 backdrop-blur-sm">
          <div className="w-full max-w-md glass-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">
                {editing ? 'Edit Folder' : 'Buat Folder Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Nama Folder *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Keuangan 2026"
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Keterangan folder..."
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-2">Warna Folder</label>
                <div className="flex items-center gap-2.5">
                  {FOLDER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-8 h-8 rounded-full cursor-pointer transition-transform ${
                        color === c ? 'scale-110 ring-2 ring-offset-2 ring-[#10B981]' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl glass-input text-sm font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#10B981] text-white text-sm font-semibold cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Simpan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
