<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/6662be5f-4952-4d1d-a0f1-f71598424300

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

---

## Modul 8 — Complaint & Audit

Aplikasi kini berjalan sebagai **full-stack** (Express + Vite) agar pengaduan tersimpan di server.

> **Status: prototype demonstrasi untuk Integrity Policy Brief Competition ID FEST 2026.** Penyimpanan berkas JSON,
> akun demo, dan notifikasi simulasi belum layak untuk menerima pengaduan masyarakat sesungguhnya, dan portal ini
> belum terintegrasi dengan sistem KLH/BPLH, OJK, maupun instansi lain.

Identitas: **Carbon Integrity Portal** (identitas utama), dengan **KarbonKita** sebagai nama aplikasi.

```bash
npm install --legacy-peer-deps   # .npmrc sudah menyetel legacy-peer-deps=true, jadi `npm install` biasa juga jalan
cp .env.example .env.local       # isi COMPLAINT_ENCRYPTION_KEY & SESSION_SECRET untuk production
npm run dev                      # http://localhost:3000  (server + frontend)
npm test                         # 29 test: logika pengaduan, API & keamanan, carbonCalc
npm run lint                     # tsc --noEmit
npm run build && npm start       # production
```

- Publik: menu **Pengaduan** di Open Publik (ajukan, lacak dengan tiket + kode akses, statistik transparansi).
- Petugas: di halaman login pilih **Petugas Pengaduan / Komite / Regulator** atau buka `/?mode=pengaduan-admin`.
  Mode dev memakai mode demo (pilih peran, kata sandi apa pun); di production akun diambil dari `COMPLAINT_USERS`.
- Integrasi KLH (e-GAKKUM LH, SP4N-LAPOR!) **belum ada**: sistem hanya mengarahkan ke kanal resmi (link-out)
  dan menyediakan ringkasan pengaduan untuk disalin/diunduh. Lihat `server/integrations.ts`.
- Folder `data/` berisi data pribadi terenkripsi dan sudah diabaikan oleh git.

- Test lama fitur "Registri Publik SRN" (iterasi AI Studio terdahulu yang sudah tidak ada di kode/UI) diarsipkan di
  `docs/legacy-tests/carbonCalc.srn-legacy.test.ts.txt`. `src/utils/carbonCalc.test.ts` kini menguji fungsi yang benar-benar dipakai.
- Deploy ke AI Studio/Cloud Run: disk tidak permanen, data pengaduan hilang saat instance berganti. Isi
  `COMPLAINT_ENCRYPTION_KEY`, `SESSION_SECRET`, dan `COMPLAINT_USERS` sebagai secret; tanpa `NODE_ENV=production`
  akun demo aktif dan kata sandinya tampil di halaman login petugas.

## Design system & keterbacaan (redesign UI/UX, November 2026)

- **Token** warna dan font ada di `src/index.css` (`@theme`): `brand-50 … brand-950` (hijau hutan/emerald), Plus Jakarta Sans, JetBrains Mono untuk kode dan nomor seri.
- **Komponen dasar** di `src/components/ui/`: `Card`, `SectionHeader`/`ModuleTag`, `StatTile` (angka + "apa yang diukur"), `Badge`/`SimulationBadge`, `Callout`, `Disclosure` (detail teknis dilipat), `Term` (istilah teknis yang bisa diklik), `ScoreMeter`, `EmptyState`.
- **Glosarium** istilah karbon dalam bahasa sehari-hari: `src/content/glossary.ts`; juga tampil sebagai "Kamus istilah" di halaman Tanya Jawab.
- **Halaman detail proyek** tersusun Modul 1–8 berurutan dengan navigasi modul yang menempel; Modul 2–6 diekspor terpisah dari `ProjectIntegrityModulesSection.tsx`.
- Logika bisnis (`src/utils/carbonCalc.ts`, termasuk CPIR), server, RBAC, enkripsi, dan audit log **tidak diubah** oleh redesign ini. Semua data proyek tetap contoh/simulasi.
- Aturan: teks minimum 12 px, kontras ≥ 4,5:1, fokus keyboard selalu terlihat, tabel lebar menjadi kartu di layar < 768 px.

## Portal mulai kosong — data dari isian pengguna (November 2026)

Prototipe ini **tidak lagi memuat data proyek bawaan** (seed proyek Wilayah A/B/E, preset "Muat Contoh", dan baris grafik
contoh "Tahap I/II" serta "TW 1/2" sudah dihapus dari kode). Saat pertama dijalankan, Open Publik menampilkan
"Belum ada data proyek". Semua angka di dasbor, grafik, dan Modul 1–8 dihitung dari isian operator.

Alur:
1. Masuk sebagai **Ruang Teknisi (Operasional)** → isi **alur input 7 tahap** atau **Impor Data** dari Excel/CSV.
2. Pada Tahap 7 tekan **Publikasikan Proyek** lalu konfirmasi → data disimpan di server (`PUT /api/projects/:id`, berkas `data/projects.json`).
3. Open Publik memuat proyek yang sudah terbit dari `GET /api/projects`; proyek tetap ada setelah halaman dimuat ulang atau server dimulai ulang.

Yang perlu diketahui:
- Isian yang kosong tampil sebagai **"Belum diisi"**; tidak ada nama lembaga, tanggal, transaksi, atau angka karangan.
  Transaksi Modul 5 hanya berasal dari tabel transaksi yang diisi (nilai = volume × harga per unit).
- **Rumus CPIR tidak diubah.** Yang berubah hanya masukannya: kini dari isian pengguna. Proyek dengan banyak isian kosong
  akan mendapat skor rendah, sesuai rumus yang sama.
- Angka yang masih ada di kode adalah **aturan perhitungan**, bukan data: bobot & ambang CPIR, rentang buffer 5–30%,
  1 ha ≈ 1,4 lapangan bola, dan batas validasi.
- Draf yang sedang diketik disimpan di `localStorage` peramban. Untuk memindahkan banyak proyek, gunakan **Impor Data**
  (Excel/CSV, lihat bagian berikut). "Proyek baru (kosong)" mengosongkan formulir.
- Validasi server (`shared/projects.ts`): kelengkapan per tahap (lihat bagian berikut), angka tidak negatif, persen ≤ 100, panjang teks
  dibatasi, gambar hanya aset lokal, maks. 200 proyek, rate limit 60 perubahan/10 menit per IP, wajib `application/json`.
- **Batas keamanan prototipe:** Ruang Operasional belum memakai login berpassword, sehingga siapa pun yang membuka
  aplikasi dapat menulis data proyek. Sebelum dipakai bersama secara luas, wajibkan autentikasi operator (SSO/IdP) dan
  RBAC pada `PUT/DELETE /api/projects`.
- Peran demo `komite` melihat pengaduan semua proyek (`projectIds: ["*"]`). Di production, atur `projectIds` per akun
  di `COMPLAINT_USERS` sesuai id proyek (lihat `GET /api/projects?status=all`).
- Untuk mengosongkan portal lagi: hentikan server lalu hapus `data/projects.json`.


## Alur input 7 tahap, navigasi baru & impor Excel/CSV (November 2026)

**Navigasi.** Satu komponen logo (`src/components/BrandLogo.tsx`) dipakai di Login, Ruang Teknisi, Open Publik, halaman
detail, dan Dasbor Pengaduan & Audit. Header: logo di kiri, menu di tengah dengan garis penanda aktif, tombol ikon di
kanan (`IconButton`, dengan tooltip dan `aria-label`): **Globe = Buka Open Publik** di Ruang Teknisi, **Kunci pas = Buka
Ruang Teknisi** di Open Publik, dan ikon keluar.

**Ruang Teknisi** kini punya tiga menu: *Input Proyek* (alur 7 tahap), *Impor Data*, dan *Daftar Proyek* (draf & terbit,
dengan Lanjutkan/Sunting, Lihat publik, Hapus berkonfirmasi). Tampilan "Semua Input" dan pil kategori lama dihapus; isian
Lokasi Hutan, Pemilik Manfaat, Bagi Hasil, Dokumentasi, dan Transaksi kini ada di Tahap 2–6.

| Tahap | Isi | Wajib untuk lanjut |
|---|---|---|
| 1 Informasi dasar | nama, Project ID, pengembang, sektor, lokasi administrasi, periode, deskripsi | nama, Project ID, pengembang, lokasi, periode |
| 2 Lokasi & kawasan | lokasi proyek, luas, info kawasan, info restorasi (sektor berbasis lahan saja) | luas > 0 |
| 3 Pemilik manfaat | nama, % kendali, struktur, afiliasi. Status integritas tidak diisi operator: proyek baru berstatus Menunggu verifikasi dan hanya peran regulator yang menetapkannya di Panel Pengawasan (`POST /api/staff/project-integrity/:id`, tercatat di Riwayat Aktivitas) | nama, kendali 1–100% |
| 4 Benefit-sharing | nilai penjualan, 4 bagian (penyeimbang otomatis ke 100%), nominal Rp, realisasi | nilai > 0, total 100% |
| 5 Dokumen & verifikasi | LVV, akreditasi, metodologi, tahap registrasi, tanggal, klaim/terverifikasi, 5 dokumen | LVV, klaim, hasil verifikasi |
| 6 Unit & transaksi | issued/transferred/retired/buffer (dihitung), vintage, transaksi Perdagangan Langsung / Bursa Karbon | volume ≤ unit yang dapat diperdagangkan; tiap transaksi bertanggal, bervolume, berharga |
| 7 Tinjau & publikasi | ringkasan Tahap 1–6, CPIR, indikator kelengkapan, peringatan data kurang, pilihan informasi publik | semua di atas |

- "Simpan & Lanjutkan" memvalidasi tahap, memfokuskan isian pertama yang salah, menyimpan draf ke server, lalu maju.
  Tahap sebelumnya selalu bisa dibuka; data tidak hilang saat mundur. Tahap & draf dipulihkan setelah halaman dimuat ulang.
- **Draf** (`publicationStatus: "draft"`) tidak tampil di Open Publik. `GET /api/projects` hanya mengembalikan proyek
  terbit; `GET /api/projects?status=all` untuk Ruang Teknisi. Server menolak publikasi bila data belum lengkap.
- "Pratinjau Open Publik" menampilkan halaman publik untuk draf tanpa menyimpannya. "Publikasikan Proyek" membuka
  dialog konfirmasi yang menyebut bagian yang tampil/disembunyikan.
- Rumus CPIR dan Modul 8 tidak diubah.

**Impor data (menu Impor Data).** Format: `.xlsx`, `.xls`, `.csv` (maks. 5 MB, 500 baris). Alur: Unggah → Pemetaan kolom
(otomatis menurut judul/alias, bisa diubah) → Pratinjau & validasi → Hasil. Validasi per baris menampilkan **baris, kolom,
dan penjelasan**: kolom wajib, format angka (format Indonesia `1.250,5`, `Rp 2.500.000.000`, `40%`), tanggal (`18/03/2026`,
`2026-03-18`, `18 Maret 2026`; tanggal mustahil ditolak), persen 0–100, total bagi hasil 100%, buffer 5–30%, Project ID
kosong/duplikat dalam berkas, dan baris contoh template. Proyek dengan Project ID yang sudah ada **hanya ditimpa bila
dicentang "Timpa proyek lama?"**. Tidak ada data yang disimpan sebelum **Konfirmasi Impor**; hasil impor berstatus draf.
Tombol unduh template tidak lagi ditampilkan di layar. Judul kolom yang dikenali (beserta aliasnya) ada di `IMPORT_FIELDS` dan `TRANSACTION_FIELDS` pada `src/utils/projectImport.ts`; pembuat template (`buildTemplateWorkbook`, `buildCsvTemplate`) tetap tersedia di kode bila ingin ditampilkan kembali.

**Keamanan pustaka Excel.** Dipakai `xlsx` (SheetJS) **0.18.5** dari npm, versi terakhir yang tersedia di registry npm.
Versi ini memiliki dua advisori: GHSA-4r6h-8v6p-xvw6 (prototype pollution) dan GHSA-5pgg-2g8v-p4x9 (ReDoS); perbaikannya
(0.20.3+) hanya didistribusikan lewat `cdn.sheetjs.com`, yang tidak dapat diakses dari lingkungan build kami. Mitigasi:
- Berkas Excel diurai **hanya di Web Worker terpisah** (`src/workers/spreadsheet.worker.ts`), hasilnya melewati
  serialisasi JSON (objek tercemar tidak ikut ke aplikasi), worker dihentikan setelah 15 detik (membatasi ReDoS).
- Batas 5 MB, 1.000 baris dibaca, 80 kolom, 5 lembar; rumus, HTML, dan gaya sel tidak dibaca.
- CSV diurai dengan parser sendiri (tanpa `xlsx`). Pustaka tidak dipakai di server.
- **Jalur peningkatan:** `npm install https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` lalu jalankan `npm test`
  (uji baca XLSX/XLS ada di `src/utils/projectImport.test.ts`). Lakukan ini sebelum dipakai di luar uji coba.

## Masuk Dasbor Pengaduan & Audit tanpa kata sandi tersimpan (mode demo)

- **Mode demo** aktif bila server berjalan **bukan** production **dan** `COMPLAINT_USERS` tidak diisi. Layar masuk
  menampilkan pilihan peran (Petugas Pengaduan, Komite Manfaat Proyek, Regulator/Auditor) dan isian "Kata sandi";
  **kata sandi apa pun (tidak kosong) diterima**. Tidak ada kata sandi demo di kode maupun di respons API.
- Peran tetap menentukan hak akses (RBAC) dan setiap login/tindakan tetap tercatat di audit log.
- **Production / pemakaian nyata:** isi `COMPLAINT_USERS` (JSON, kata sandi nyata). Saat variabel ini diisi, mode demo
  otomatis mati dan kata sandi diperiksa (hash scrypt). Dengan `NODE_ENV=production` tanpa `COMPLAINT_USERS`, tidak ada
  yang bisa masuk.

## Versi demo di GitHub Pages

GitHub Pages hanya menyajikan berkas statis, sehingga server Express tidak ikut berjalan. Untuk itu tersedia build demo yang meniru seluruh endpoint `/api/*` langsung di peramban (`src/demo/mockApi.ts`).

- Data proyek, pengaduan, dan riwayat aktivitas tersimpan di localStorage milik setiap pengunjung. Tidak ada data yang dikirim ke server mana pun.
- Saat pertama dibuka sudah tersedia satu proyek contoh dan dua pengaduan contoh. Untuk kembali ke data awal, hapus data situs di pengaturan peramban.
- Tidak ada integrasi dengan instansi pemerintah dan tidak ada kredensial di frontend. Versi ini hanya untuk peragaan, bukan sistem pengaduan resmi.

Cara menerbitkan:

1. Push repository ke GitHub (cabang `main`).
2. Di Settings, Pages, pilih Source GitHub Actions.
3. Alur `.github/workflows/pages.yml` menjalankan tes, lint, lalu `npm run build:pages` dengan `VITE_STATIC_DEMO=true` dan base path sesuai nama repository.
4. Situs tersedia di `https://<nama-pengguna>.github.io/<nama-repository>/`.

Uji lokal:

```bash
VITE_STATIC_DEMO=true VITE_BASE_PATH=/ npm run build:pages
npx vite preview
```
