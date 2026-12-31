import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  Star,
  ExternalLink,
  FileDown,
  Pencil,
  Trash2,
  AlertTriangle,
  FileSpreadsheet,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import {
  addSpreadsheet,
  deleteSpreadsheet,
  mapFirestoreError,
  markSpreadsheetOpened,
  subscribeFolders,
  subscribeSpreadsheets,
  toggleFavoriteSpreadsheet,
  updateSpreadsheet,
} from '../services/firestoreService';
import type { FolderItem, SpreadsheetItem } from '../types/models';

const CATEGORIES = ['Keuangan', 'Operasional', 'Penjualan', 'Pribadi', 'Akademik', 'Lainnya'];

export const SpreadsheetsPage: React.FC = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<SpreadsheetItem[]>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterFolder, setFilterFolder] = useState('ALL');
  const [sortBy, setSortBy] = useState<'updated' | 'name' | 'opened'>('updated');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SpreadsheetItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Keuangan');
  const [folderId, setFolderId] = useState<string>('');
  const [tagsInput, setTagsInput] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState(false);

  useEffect(() => {
    if (!user) return;
    const unsub1 = subscribeSpreadsheets(
      user.uid,
      (data) => {
        setItems(data);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setNotice({ type: 'error', text: mapFirestoreError(err) });
      }
    );
    const unsub2 = subscribeFolders(user.uid, setFolders);
    return () => {
      unsub1();
      unsub2();
    };
  }, [user]);

  const folderMap = useMemo(() => {
    const map: Record<string, FolderItem> = {};
    folders.forEach((f) => {
      if (f.id) map[f.id] = f;
    });
    return map;
  }, [folders]);

  const filteredItems = useMemo(() => {
    return items
      .filter((item) => {
        const q = search.trim().toLowerCase();
        const matchSearch =
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.url.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q));
        const matchCat = filterCategory === 'ALL' || item.category === filterCategory;
        const matchFolder =
          filterFolder === 'ALL' ||
          (filterFolder === 'NONE' ? !item.folderId : item.folderId === filterFolder);
        return matchSearch && matchCat && matchFolder;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'opened') {
          const aTime = a.lastOpenedAt ? new Date(String(a.lastOpenedAt)).getTime() : 0;
          const bTime = b.lastOpenedAt ? new Date(String(b.lastOpenedAt)).getTime() : 0;
          return bTime - aTime;
        }
        return 0;
      });
  }, [items, search, filterCategory, filterFolder, sortBy]);

  const openCreateModal = () => {
    setEditingItem(null);
    setName('');
    setUrl('');
    setDescription('');
    setCategory('Keuangan');
    setFolderId('');
    setTagsInput('');
    setIsFavorite(false);
    setDuplicateWarning(false);
    setNotice(null);
    setModalOpen(true);
  };

  const openEditModal = (item: SpreadsheetItem) => {
    setEditingItem(item);
    setName(item.name);
    setUrl(item.url);
    setDescription(item.description);
    setCategory(item.category || 'Lainnya');
    setFolderId(item.folderId || '');
    setTagsInput(item.tags.join(', '));
    setIsFavorite(item.isFavorite);
    setDuplicateWarning(false);
    setNotice(null);
    setModalOpen(true);
  };

  const checkDuplicateUrl = (candidateUrl: string): boolean => {
    const normalized = candidateUrl.trim().toLowerCase();
    return items.some(
      (it) => it.url.trim().toLowerCase() === normalized && it.id !== editingItem?.id
    );
  };

  const handleSave = async (e: React.FormEvent, forceDuplicate = false) => {
    e.preventDefault();
    if (!user) return;
    setNotice(null);

    if (!name.trim()) {
      setNotice({ type: 'error', text: 'Nama spreadsheet wajib diisi.' });
      return;
    }
    if (!url.trim() || !/^https?:\/\/.+/i.test(url.trim())) {
      setNotice({
        type: 'error',
        text: 'Masukkan URL tautan yang valid (diawali http:// atau https://).',
      });
      return;
    }

    if (!forceDuplicate && checkDuplicateUrl(url)) {
      setDuplicateWarning(true);
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      setSaving(true);
      if (editingItem?.id) {
        await updateSpreadsheet(user.uid, editingItem.id, {
          name: name.trim(),
          url: url.trim(),
          description: description.trim(),
          category,
          folderId: folderId || null,
          tags,
          isFavorite,
        });
        setNotice({ type: 'success', text: 'Tautan spreadsheet berhasil diperbarui.' });
      } else {
        await addSpreadsheet(user.uid, {
          name: name.trim(),
          url: url.trim(),
          description: description.trim(),
          category,
          folderId: folderId || null,
          tags,
          isFavorite,
        });
        setNotice({ type: 'success', text: 'Tautan spreadsheet berhasil ditambahkan.' });
      }
      setModalOpen(false);
      setDuplicateWarning(false);
    } catch (err) {
      setNotice({ type: 'error', text: mapFirestoreError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: SpreadsheetItem) => {
    if (!user || !item.id) return;
    if (!window.confirm(`Hapus tautan "${item.name}"?`)) return;
    try {
      await deleteSpreadsheet(user.uid, item.id, item.name);
      setNotice({ type: 'success', text: `"${item.name}" telah dihapus.` });
    } catch (err) {
      setNotice({ type: 'error', text: mapFirestoreError(err) });
    }
  };

  const handleOpenExternal = async (item: SpreadsheetItem) => {
    window.open(item.url, '_blank', 'noopener,noreferrer');
    if (user && item.id) {
      try {
        await markSpreadsheetOpened(user.uid, item.id, item.name);
      } catch {
        // Abaikan jika gagal log
      }
    }
  };

  const detectProviderBadge = (link: string): string => {
    if (link.includes('docs.google.com/spreadsheets')) return 'Google Sheets';
    if (link.includes('onedrive.live.com') || link.includes('sharepoint.com') || link.includes('office.com')) {
      return 'Excel Online';
    }
    return 'Web Link';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Spreadsheet Library</h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
            Simpan, kelompokkan, dan akses tautan Google Sheets maupun Microsoft Excel Online Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#15370D] hover:bg-[#234d19] text-[#FFF2B4] font-semibold text-sm shadow-sm transition-all active:scale-95 cursor-pointer"
        >
          <Plus className="w-4.5 h-4.5" />
          <span>Tambah Link Spreadsheet</span>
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

      {/* Filter & Pencarian */}
      <div className="glass-card p-3.5 sm:p-4 rounded-2xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, tag, atau URL..."
            className="w-full pl-9 pr-3 py-2 rounded-xl glass-input text-sm focus:outline-none focus:border-[#10B981]"
          />
        </div>

        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="px-3 py-2 rounded-xl glass-input text-sm focus:outline-none focus:border-[#10B981]"
        >
          <option value="ALL">Semua Kategori</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={filterFolder}
          onChange={(e) => setFilterFolder(e.target.value)}
          className="px-3 py-2 rounded-xl glass-input text-sm focus:outline-none focus:border-[#10B981]"
        >
          <option value="ALL">Semua Folder</option>
          <option value="NONE">Tanpa Folder</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'updated' | 'name' | 'opened')}
          className="px-3 py-2 rounded-xl glass-input text-sm focus:outline-none focus:border-[#10B981]"
        >
          <option value="updated">Urutkan: Terbaru Diubah</option>
          <option value="name">Urutkan: Nama (A-Z)</option>
          <option value="opened">Urutkan: Terakhir Dibuka</option>
        </select>
      </div>

      {/* Daftar Spreadsheet */}
      {loading ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#10B981] mx-auto mb-2" />
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            Memuat daftar spreadsheet...
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <FileSpreadsheet className="w-10 h-10 text-[#64748B] mx-auto mb-3 opacity-60" />
          <p className="font-semibold text-sm sm:text-base">Belum ada spreadsheet yang cocok</p>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-1">
            Klik tombol "Tambah Link Spreadsheet" untuk menyimpan tautan pertama Anda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
          {filteredItems.map((item) => {
            const folder = item.folderId ? folderMap[item.folderId] : undefined;
            return (
              <div
                key={item.id}
                className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#10B981]/15 text-[#065F46] dark:text-emerald-300">
                      {detectProviderBadge(item.url)}
                    </span>
                    <button
                      type="button"
                      onClick={() => user && toggleFavoriteSpreadsheet(user.uid, item)}
                      className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      title={item.isFavorite ? 'Hapus dari favorit' : 'Tandai favorit'}
                    >
                      <Star
                        className={`w-4.5 h-4.5 ${
                          item.isFavorite
                            ? 'text-amber-500 fill-amber-500'
                            : 'text-[#64748B] dark:text-slate-400'
                        }`}
                      />
                    </button>
                  </div>

                  <h3 className="font-bold text-base truncate">{item.name}</h3>
                  {item.description && (
                    <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1 line-clamp-2">
                      {item.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 mt-3">
                    <span className="px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-[11px] font-medium">
                      {item.category}
                    </span>
                    {folder && (
                      <span
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium text-white"
                        style={{ backgroundColor: folder.color || '#10B981' }}
                      >
                        {folder.name}
                      </span>
                    )}
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-[#065F46] dark:text-emerald-300 text-[11px]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenExternal(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#15370D] hover:bg-[#234d19] text-[#FFF2B4] text-xs font-semibold cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Buka</span>
                    </button>
                    <Link
                      to={`/export?url=${encodeURIComponent(item.url)}&name=${encodeURIComponent(item.name)}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl glass-input hover:border-[#10B981] text-xs font-semibold"
                      title="Ekspor ke format lain"
                    >
                      <FileDown className="w-3.5 h-3.5 text-[#10B981]" />
                      <span>Export</span>
                    </Link>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="p-2 rounded-lg text-[#64748B] dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      title="Edit"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="p-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      title="Hapus"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah/Edit Glassmorphism */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111827]/55 backdrop-blur-sm">
          <div className="w-full max-w-lg glass-card rounded-3xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">
                {editingItem ? 'Edit Tautan Spreadsheet' : 'Tambah Tautan Spreadsheet'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {duplicateWarning && (
              <div className="mb-4 p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span>URL Duplikat Terdeteksi</span>
                </div>
                <p>Tautan URL yang sama sudah pernah disimpan di library Anda.</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={(e) => handleSave(e, true)}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold cursor-pointer"
                  >
                    Tetap Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => setDuplicateWarning(false)}
                    className="px-3 py-1.5 rounded-lg border border-amber-500/40 font-semibold cursor-pointer"
                  >
                    Ubah URL
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={(e) => handleSave(e, false)} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Nama Spreadsheet *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Laporan Keuangan Q1"
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  URL Spreadsheet (Google Sheets / Excel Online) *
                </label>
                <input
                  type="url"
                  required
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    setDuplicateWarning(false);
                  }}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Catatan singkat isi spreadsheet..."
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Kategori</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl glass-input text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Folder</label>
                  <select
                    value={folderId}
                    onChange={(e) => setFolderId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl glass-input text-sm"
                  >
                    <option value="">Tanpa Folder</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Tags (pisahkan dengan koma)</label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="keuangan, 2026, bulanan"
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isFavorite}
                  onChange={(e) => setIsFavorite(e.target.checked)}
                  className="w-4 h-4 rounded text-[#10B981]"
                />
                <span>Tandai sebagai favorit</span>
              </label>

              <div className="flex justify-end gap-2 pt-3">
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
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingItem ? 'Simpan Perubahan' : 'Simpan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
