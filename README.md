# SHEEV — Your Data, Your Format.

**Live App (Vercel):** https://sheev-ten.vercel.app

SHEEV adalah Progressive Web Application (PWA) untuk mengelola tautan spreadsheet, mengelompokkan ke dalam folder, mengimpor berbagai format file maupun gambar (OCR), mengedit data di Smart Preview, serta mengekspor ke berbagai format dokumen dan gambar — seluruh pemrosesan file berjalan **100% lokal di browser** tanpa backend server berbayar.

---

## Fitur Utama

1. **Autentikasi & Keamanan Firebase**
   - Registrasi & Login Email/Password, Login Google, Lupa Password, dan Session Persistence.
   - Profil pengguna otomatis tersinkronisasi di Cloud Firestore (`users/{uid}`).
   - Dilindungi oleh `firestore.rules` berbasis `request.auth.uid`.
2. **Dashboard & Navigasi Sidebar**
   - Tampilan *glassmorphism* dengan **Light Mode & Dark Mode**.
   - Navigasi khusus Sidebar yang terkelompok rapi dan ramah pengguna di HP maupun desktop.
3. **Spreadsheet Library, Folder, Favorit, & Riwayat**
   - Simpan tautan Google Sheets & Microsoft Excel Online, deteksi URL duplikat, kategori, tag, pencarian, dan sorting.
   - Manajemen folder berwarna dengan penghapusan aman (spreadsheet di dalamnya tidak ikut terhapus).
   - Sinkronisasi Favorit & Riwayat aktivitas dengan filter tanggal dan jenis aktivitas.
4. **Import Engine, OCR, PDF, DOCX, & Smart Preview**
   - Mendukung impor **XLSX, XLS, ODS, CSV, TXT, JSON, XML, HTML, DOCX, PDF, PNG, JPG, JPEG, WEBP**.
   - Ekstraksi halaman PDF pilihan (mendukung PDF scan via OCR lokal `tesseract.js`).
   - Smart Import Preview untuk mengedit sel, header, menambah/menghapus baris & kolom, serta menghapus baris duplikat sebelum ekspor.
5. **Export Engine & Image Export Studio**
   - Mendukung ekspor nyata ke **11 format**: XLSX, CSV, ODS, PDF, TXT, HTML, JSON, XML, PNG, JPG, WEBP.
   - Mendukung pengambilan data langsung dari **tautan Google Sheets publik** dengan **deteksi multi-tab** serta pilihan mode **Digabung (1 file memanjang)** atau **Dipisah (per tab)**.
   - Mempertahankan bentuk grid riil spreadsheet, *merged cells*, format tanggal, serta opsi **Pakai Warna Asli** atau **Polos (Tanpa Warna)**.
6. **PWA (Add to Home Screen)**
   - Dapat dipasang di Android, iPhone, Windows, macOS, dan tablet.

---

## Menjalankan Secara Lokal

```powershell
npm install
npm run dev
```

Buka `http://localhost:5173` di browser.

Untuk build produksi:

```powershell
npm run typecheck
npm run build
```

---

## Konfigurasi Firebase & Deployment Vercel

1. Salin `.env.example` menjadi `.env.local` dan isi konfigurasi Firebase project (`sheev51`).
2. Pastikan di **Firebase Console → Authentication → Sign-in method**, metode **Email/Password** dan **Google** sudah aktif.
3. Pastikan `sheev-ten.vercel.app` sudah ditambahkan ke **Authentication → Settings → Authorized domains**.
4. Publikasikan isi file `firestore.rules` ke **Firestore Database → Rules**.
5. Untuk deploy pembaruan ke Vercel melalui CLI:
   ```powershell
   npx vercel --prod --yes
   ```
