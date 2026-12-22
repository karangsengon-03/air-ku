# AirKu — Manajemen Iuran Air Desa

**PWA manajemen tagihan air berbasis Next.js + Firebase**
Dikelola oleh HIPPAM Karang Sengon, Desa Karang Sengon, Klabang - Bondowoso - Jawa Timur.

---

## Versi Terkini

**v1.10.0** — Desember 2026

---

## Teknologi

| Layer | Stack |
|---|---|
| Framework | Next.js 16.4.3 (Turbopack) |
| UI | React 19, Tailwind CSS 4, Lucide React |
| Database | Firebase Firestore (realtime) |
| Auth | Firebase Authentication |
| State | Zustand |
| Form | React Hook Form + Zod |
| Chart | Recharts |
| PDF | jsPDF 4.2.1 |
| Excel | ExcelJS 4.4.0 |
| Query | TanStack React Query |
| Host | Vercel |

---

## Fitur Utama

### Manajemen Pelanggan
- Tambah, edit, hapus pelanggan aktif
- Status: Aktif / Non-Aktif / Pindah
- Nomor sambungan auto-format dengan alokasi range dari Pengaturan (format: 001–999, atau 0001–9999 otomatis)
- Dropdown nomor sambungan — nomor terpakai tidak bisa dipilih ganda
- **Tanggal Terdaftar** — bisa diisi manual (default: waktu submit). Ini yang menentukan sejak bulan apa pelanggan wajib ditagih; pelanggan tidak akan pernah tampil menunggak/belum-dientry untuk bulan sebelum tanggal ini
- **Tanggal Nonaktif/Pindah** — diisi otomatis (hari ini) atau manual saat status diubah dari Aktif. Pelanggan berhenti ditagih sejak bulan setelah tanggal ini
- **Reaktivasi** — status bisa dikembalikan ke Aktif kapan saja. Tanggal terdaftar TIDAK berubah, jadi tunggakan lama tetap ditagih. Admin mengisi "Nonaktif sejak" dan "Aktif kembali sejak"; bulan di antara keduanya tidak ditagih (bulan saat berhenti dan bulan saat aktif lagi tetap ditagih). Riwayat masa nonaktif bisa ditambah atau dihapus di form edit pelanggan
- Riwayat pendaftaran pertama (`tanggalPendaftaranPertama`) tetap tersimpan terpisah dan tidak pernah berubah, murni sebagai jejak historis

### Sistem Tarif
- Abonemen bulanan
- Multi-blok tarif: tipe **Flat** (iuran tetap) atau **Per m³** (berdasarkan meter air)
- Blok dinamis — bisa 2, 3, 4 blok atau lebih
- Riwayat perubahan tarif tersimpan

### Entry Tagihan & Pembayaran
- **Mode Iuran Rata** — input nominal langsung tanpa meter
- **Mode Meter Air** — input meter awal & akhir, sistem hitung otomatis
- **Mode Pembayaran** (setting global):
  - Per Member — admin pilih Langsung Lunas atau Catat Tagihan per transaksi
  - Global Langsung Lunas — semua entry otomatis lunas
  - Global Catat Tagihan — semua entry dicatat dulu, tandai lunas terpisah
- **Meter awal otomatis** — diisi dari meter akhir pencatatan terakhir (juga bila ada bulan yang terlewat, dengan keterangan), dan tetap bisa diubah manual. Bila sesudahnya ada bulan iuran rata, petugas mengisi sendiri agar air yang sudah dibayar tidak tertagih lagi
- **Satu tagihan per pelanggan per bulan**, tidak boleh negatif — dicek aplikasi dan `firestore.rules`
- Menyimpan tagihan memerlukan koneksi internet

### Status Tagihan 3 Tier
| Status | Warna | Kondisi |
|---|---|---|
| **Lunas** | Hijau | Sudah bayar |
| **Ditagih** | Oranye | Sudah dientry, belum bayar |
| **Menunggak** | Merah | Belum bayar dan sudah lewat batas aman bulan ini (baik sudah dientry maupun belum) |

**Periode tagihan (sejak v1.8.0)** — periode tagihan mulai tanggal 25 (sejak v1.10.0; sebelumnya 20); batas Menunggak tetap dinamis (hari terakhir bulan − 1), jadi untuk bulan 30 hari periode = tgl 25–28 dan Menunggak mulai tgl 29. Satu fungsi (`getStatusTampil` di `src/lib/helpers.ts`) menentukan label di semua halaman. Pelanggan aktif yang belum punya dokumen tagihan untuk suatu bulan tampil sebagai:

| Kondisi (tanpa dokumen tagihan) | Label | Nominal |
|---|---|---|
| Tanggal 1–19 | **Belum Periode** (netral) | Rp 0 |
| Dalam periode tagihan | **Perlu Dientry** (amber) | Rp 0 |
| Lewat batas | **Menunggak** + penanda Perlu Dientry | Rp 0 |

Pembayaran lebih awal (sebelum tanggal 25) tetap boleh dicatat kapan pun.

### Export Rekap
- **3 cakupan**: Bulan Ini (bulan yang sedang dibuka di menu Rekap), Tahunan (dropdown hanya menampilkan tahun yang benar-benar punya data tagihan — dideteksi otomatis), Keseluruhan (3 tahun terakhir dari sekarang, lihat `EXPORT_KESELURUHAN_TAHUN_TERAKHIR` di `constants.ts`)
- **2 format**: PDF (jsPDF, landscape A4, dengan nomor halaman) dan Excel (ExcelJS, 2 sheet)
- Laporan multi-bulan (Tahunan/Keseluruhan) berisi dua bagian: **Ringkasan Per Bulan** (agregat: jumlah pelanggan, Lunas/Ditagih/Menunggak, total terkumpul & tagihan) dan **Detail Per Pelanggan Per Bulan** (rincian tiap baris tagihan, sama seperti tampilan Rekap satu-bulan tapi mencakup banyak bulan)
- Bulan-bulan di masa depan (belum terjadi) tidak ikut dihasilkan — cakupan berhenti di bulan berjalan sungguhan
- Excel pakai **ExcelJS**, bukan `xlsx`/SheetJS — `xlsx` versi npm registry punya 2 kerentanan keamanan high-severity (Prototype Pollution, ReDoS) yang perbaikannya cuma dirilis lewat CDN pribadi SheetJS (tidak dipublikasikan ulang ke npm), sehingga `npm audit` akan selalu melaporkannya tanpa solusi. ExcelJS aktif dipelihara di npm registry dan tidak membawa kerentanan setara

### Tunggakan
- Cek otomatis setiap hari
- Batas bayar: (hari terakhir bulan − 1) — mis. tgl 30 untuk bulan 31 hari, tgl 27/28 untuk Februari non-kabisat/kabisat
- Virtual entry untuk pelanggan yang belum dientry sama sekali
- Filter createdAt — pelanggan baru tidak masuk tunggakan bulan sebelum terdaftar
- **Tandai Lunas Semua Tagihan** — satu dialog dengan rincian per bulan dan total (mis. Juni 30.000 + Juli 40.000 = 70.000) untuk pelanggan yang membayar tunggakan sekaligus
- Bulan tanpa dokumen tagihan tidak menambah nominal (Rp 0 + penanda Perlu Dientry); ringkasan menampilkan pil "Belum termasuk N bulan Perlu Dientry"

### Role & Akses
| Fitur | Admin | Penagih | Viewer (Warga) |
|---|---|---|---|
| Entry + Langsung Lunas | ✓ | ✓ | — |
| Entry Catat Tagihan | ✓ | ✓ | — |
| Tandai Lunas | ✓ | ✓ | — |
| Hapus / koreksi tagihan | ✓ | ✓ | — |
| Kelola Pelanggan | ✓ | — | — |
| Pengaturan | ✓ | — | — |
| Lihat Data | ✓ | ✓ | ✓ |

**Viewer** (`warga@air.ku`) — 1 akun bersama untuk transparansi warga. Hanya bisa lihat Dashboard, Tagihan, Pelanggan, Tunggakan, dan Grafik.

### Menu Lengkap
- **Beranda** — ringkasan bulan ini, stat Lunas/Ditagih/Menunggak
- **Entry Bayar** — catat pembayaran per pelanggan
- **Tagihan** — daftar tagihan bulan aktif dengan filter status
- **Pelanggan** — manajemen data pelanggan
- **Pengaturan** — tarif, dusun/RT, alokasi nomor, mode pembayaran
- **Rekap** — laporan bulanan (periode dipilih lewat tombol bulan di Header), export PDF/Excel (Bulan Ini/Tahunan/Keseluruhan), kirim WA kolektif
- **Tunggakan** — daftar pelanggan menunggak
- **Grafik** — tren pendapatan dan pemakaian
- **Operasional** — catat pengeluaran PAM (admin only); hero menampilkan total pengeluaran bulan itu beserta "% dari pendapatan" bulan yang sama
- **Log Aktivitas** — catatan teknis "siapa melakukan apa" (admin only), retensi 30 hari — lihat [Retensi Log Aktivitas](#retensi-log-aktivitas). Filter tanggal memakai tanggal lokal (WIB); perubahan Dusun/RT, Info Organisasi, serta Export/Import Backup ikut tercatat (hanya ringkasan, tanpa isi data pelanggan); pengaturan Mode Tunggakan dihapus di v1.8.1, entri lamanya (“Ubah Mode Tunggakan”) tetap tampil sampai habis masa retensi tetapi tidak ditawarkan di filter Jenis Aksi

---

## Struktur Folder

```
src/
├── app/                    # Next.js App Router
│   ├── (app)/             # Halaman utama (butuh auth)
│   └── (auth)/            # Login
├── components/
│   ├── features/          # Komponen per fitur
│   ├── layout/            # Header, BottomNav, AppShell
│   └── ui/                # Komponen UI umum
├── hooks/                 # useAuth, useData, useSettings
├── lib/                   # db, helpers, export, constants
├── schemas/               # Validasi Zod
├── store/                 # Zustand store
└── types/                 # TypeScript types
```

---

## Panduan Tampilan

Semua nilai ada di bagian `:root` / `.dark` pada `src/app/globals.css`. Pakai tokennya, jangan menulis angka atau warna langsung.

| Token | Ukuran | Dipakai untuk |
|---|---|---|
| `--fs-2xl` | 28 | Angka utama di kartu ringkasan |
| `--fs-xl` | 22 | Judul halaman, angka penting |
| `--fs-lg` | 18 | Judul kartu atau dialog |
| `--fs-md` | 16 | Isi, nama, tombol, kolom isian |
| `--fs-sm` | 14 | Keterangan |
| `--fs-xs` | 13 | Pill status, label navigasi (terkecil) |

- Warna teks: `--color-txt` (utama), `--color-txt2` (pendukung), `--color-txt3` (keterangan kecil).
- Status: `--color-lunas`, `--color-tunggakan`, `--color-belum`, dengan latar `--tint-*`.
- Jarak kelipatan 4 (`--space-*`); kartu `--radius`, tombol dan kolom `--radius-sm`; area sentuh minimal `--tap` (48px).
- Ikon aplikasi: `public/icons/` dan `src/app/favicon.ico`. Varian `maskable` berlatar penuh (dipotong oleh Android), `apple-touch-icon` persegi (dibulatkan oleh iOS), selain itu bersudut bulat.

---

## Setup & Deploy

### Prasyarat
- Node.js 24.x
- Firebase project dengan Firestore + Authentication aktif

### Environment Variables
Buat file `.env.local`:
```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

### Install & Run
```bash
npm install --legacy-peer-deps
npm run dev        # development
npm run build      # production build
```

### Deploy Firestore Rules
**v1.9.0 mengubah rules.** Urutannya: (1) deploy aplikasi, (2) pastikan semua perangkat petugas sudah menampilkan v1.9.0, (3) baru terbitkan rules. Aplikasi versi lama tidak bisa mencatat tagihan setelah rules baru aktif. Bisa lewat Firebase Console (Firestore → Rules → tempel isi `firestore.rules` → Publish) atau:

```bash
firebase deploy --only firestore:rules
```

⚠️ **PENTING sejak v1.5.0**: perintah ini WAJIB dijalankan setelah update untuk mengaktifkan perbaikan retensi Log Aktivitas (lihat di bawah). Deploy kode aplikasi ke Vercel/hosting SAJA tidak cukup — rules Firestore adalah sistem terpisah yang harus di-deploy sendiri lewat Firebase CLI. Kalau langkah ini terlewat, rules lama tetap aktif di server dan auto-hapus log tidak akan berfungsi meski kodenya sudah benar.

### Retensi Log Aktivitas

Sejak v1.5.0, Log Aktivitas disimpan **murni berdasarkan usia — 30 hari, tanpa batas jumlah entri**. Tidak ada peran (termasuk admin) yang bisa menghapus log secara manual lewat aplikasi; penghapusan hanya terjadi otomatis saat sebuah log sudah berusia lebih dari 30 hari, dan aturan ini ditegakkan di level Firestore Rules (server), bukan cuma di kode aplikasi.

**Kenapa begini:** Log Aktivitas di sini murni catatan teknis jangka pendek ("siapa baru saja mengedit/entry/hapus apa") untuk kebutuhan operasional harian — bukan arsip audit jangka panjang. Untuk sengketa terkait pembayaran atau tanggal bayar pelanggan, sumber kebenarannya adalah riwayat tagihan/pelanggan di menu Tagihan, Rekap, dan Pelanggan — data itu permanen dan tidak kena aturan hapus ini sama sekali. Storage untuk log sendiri kecil (ratusan-ribuan entri hanya beberapa ratus KB–MB), jadi tidak ada alasan performa untuk membatasi jumlah; usia 30 hari sudah cukup untuk kebutuhan teknis sehari-hari.

**Cara kerja teknis:**
- `firestore.rules` (`/activityLog/{id}`): `allow delete` hanya true jika `resource.data.ts` (waktu log dibuat) sudah lebih dari 30 hari dari `request.time` (waktu server saat ini). Ini berlaku untuk SIAPA PUN yang mencoba, termasuk admin — tidak ada jalur "hapus manual" di rules ini sama sekali.
- `pruneOldActivityLogs()` (`src/lib/db.ts`): dipanggil otomatis (silent, admin only) setiap kali menu Log Aktivitas dibuka. Query mengambil log dengan margin 31 hari (bukan tepat 30) sebagai jaga-jaga terhadap selisih jam antara klien dan server Firestore, supaya dokumen yang lolos query dijamin memenuhi syarat 30 hari versi rules.
- Menu Log Aktivitas tetap menampilkan maksimal 500 entri terbaru sekaligus di layar — ini murni batas TAMPILAN untuk performa render, bukan batas penghapusan. Kalau log di database lebih dari 500 (karena belum genap 30 hari), sisanya tetap tersimpan, hanya tidak ditampilkan sekaligus.

---

## Skema Versi

Format: **MAJOR.MINOR.PATCH**

| Jenis | Kapan | Contoh |
|---|---|---|
| PATCH | Bugfix, fix tampilan | `1.3.0` → `1.3.1` |
| MINOR | Fitur baru, menu baru | `1.3.x` → `1.4.0` |
| MAJOR | Perubahan arsitektur besar | `1.x.x` → `2.0.0` |

Versi otomatis dibaca dari `package.json` → tampil di Header dan halaman Pengaturan.

---

## Riwayat Versi

| Versi | Tanggal | Ringkasan |
|---|---|---|
| **1.10.0** | Des 2026 | Keterbacaan dan konsistensi tampilan — **skema data dan `firestore.rules` tidak berubah**. Periode tagihan mulai **tanggal 25** (sebelumnya 20). Teks: satu jenis huruf, 6 ukuran (terkecil 13), warna teks berkontras ≥ 4,5:1 di tema terang dan gelap. Tombol dan kolom minimal 48px, jarak tepi 16px. Tema gelap juga berlaku di login dan layar offline. Ikon di app, tab browser, dan setelah diinstal berasal dari satu gambar. Tambah pelanggan lewat tombol melayang (FAB); tombol tengah diberi label Entry. Sapaan pindah ke bawah nama menu dan organisasi, dan berganti-ganti menurut jam, hari, hari nasional, peran, periode tagihan, dan koneksi (`src/lib/sapaan.ts`). |
| **1.9.0** | Des 2026 | **`firestore.rules` berubah dan harus diterbitkan.** Tagihan ganda dan negatif ditolak di server; penagih sama dengan admin untuk urusan tagihan (catat, tandai lunas, koreksi, hapus); log mencatat akun dan peran sebenarnya; gembok aplikasi ditegakkan server dan tercatat di log. Penagih bisa Catat Tagihan dan Tandai Lunas di Entry, Tagihan, dan Tunggakan. Meter awal otomatis dari pencatatan terakhir. Struk PDF/WA merinci semua blok dan iuran rata dengan benar. Rekap tetap menghitung pembayaran pelanggan yang kemudian nonaktif/pindah. Tunggakan tidak lagi memuat bulan yang belum lewat batas. Reaktivasi: masa nonaktif tidak ditagih, tunggakan lama tetap. Pengaturan gagal dimuat tidak lagi diganti tarif bawaan. Restore melewati tagihan ganda dan tidak mengubah status gembok. Next.js 16.4.3 → 16.5.3. |
| **1.8.2** | Okt 2026 | Penyempurnaan akhir sebelum deploy — **skema Firestore, query, dan aturan akses TIDAK berubah** (`firestore.rules` tidak perlu dideploy ulang). **Next.js 16.3.1 → 16.4.3** (satu-satunya pustaka yang berubah). **Impor backup**: tanggal pelanggan (`tanggalTerdaftar`, `tanggalPendaftaranPertama`, `tanggalNonaktif`) kini dikembalikan menjadi Timestamp (dulu tertinggal sebagai teks sehingga terbaca kosong); log aktivitas yang sudah ada di database dilewati (log bersifat append-only di rules, menimpanya ditolak dan menggagalkan impor); tanggal rusak dibiarkan apa adanya. **Grafik**: tombol "Tampilkan semua" untuk menampilkan angka di semua titik/batang (selaras prototipe). Dua berkas PDF rekap berisi data pelanggan dihapus dari repo. |
| **1.8.1** | Okt 2026 | Perbaikan akhir penyempurnaan v1.8.0 — **skema Firestore, query, aturan akses, dan pustaka TIDAK berubah**. **Impor backup tangguh**: koleksi opsional yang hilang dianggap kosong, bentuk berkas divalidasi SEBELUM penulisan apa pun (tidak ada impor sebagian), `settings` dibuat bila dokumen belum ada, pesan gagal menyebut impor aman diulang. **Log tidak lagi menahan aksi**: 13 titik log memakai pencatat aman tanpa menunggu; Keluar menulis log paling lama 1,5 detik lalu keluar apa pun nasib log; “Tandai Semua Lunas” tidak berhenti karena log. **Login**: tautan “Lupakan akun ini” (konfirmasi di kartu, hanya dua kunci dihapus, form langsung kosong); **satu alur Keluar** di Header dan Pengaturan dengan pilihan melupakan akun tersimpan; **tanpa kilatan** di ponsel lambat (penahan berukuran kartu sampai akun tersimpan terbaca, tak ada input yang bisa diketik sebelum JS aktif). Pengaturan **Mode Tunggakan dihapus** (tak pernah dibaca logika mana pun; entri Log lama tetap tampil dan tidak ditawarkan di filter). **Istilah status seragam** di PDF struk, teks WA, PDF Rekap, dan Excel (Lunas · Ditagih · Menunggak · Perlu Dientry · Belum Periode). 493 unit test lulus (326 pada v1.8.0) + 0 TS error + 0 ESLint + production build |
| **1.8.0** | Okt 2026 | Penyempurnaan logika & fitur pasca-redesain (**skema Firestore, query, hak akses per peran, dan pustaka TIDAK berubah**). **Aturan periode tagihan**: periode mulai tgl 20 (batas Menunggak tetap dinamis: hari terakhir bulan − 1; bulan 30 hari = periode 20–28, Menunggak mulai 29), satu fungsi status (`getStatusTampil`) dipakai Dashboard, Tagihan, Entry, Tunggakan, dan Detail Pelanggan; status baru **"Perlu Dientry"** (pelanggan aktif tanpa dokumen pada periode, Rp 0) dan **"Belum Periode"** (tgl 1–19); kata "Belum" sebagai label status riwayat diganti "Ditagih"; riwayat Detail Pelanggan memuat baris turunan per bulan ("Iuran Rata/0 m³" untuk iuran rata); bayar lebih awal tetap boleh. **Tunggakan**: dialog **"Tandai Lunas Semua Tagihan"** dengan rincian per bulan + total (memperbaiki bug yang hanya mengonfirmasi tagihan terakhir). **Navigasi bulan tunggal** di Rekap dan Operasional (lewat Header; label periode non-interaktif). **Operasional**: hero "% dari pendapatan bulan ini". **Log Aktivitas**: lima aksi baru tercatat (Ubah Mode Tunggakan, Ubah Dusun dan RT, Ubah Info Organisasi, Export Backup, Import Backup; kegagalan log tidak menggagalkan aksi utama) dan filter tanggal memakai tanggal lokal (WIB), bukan UTC. **Login**: tombol "Masuk" akun tersimpan kini nonaktif dengan teks "Memuat…" selama proses, dan peringatan hidrasi di konsol hilang (akun tersimpan dibaca setelah hidrasi; isi `localStorage`, alur masuk, dan sesi tidak berubah). 326 unit test lulus (139 pada v1.7.0; termasuk 18 uji komponen Login akun tersimpan: tombol nonaktif, hidrasi, `localStorage` tak berubah) + 0 TS error + 0 ESLint + production build |
| **1.7.0** | Okt 2026 | Redesain UI/UX menyeluruh seluruh halaman (Dashboard, Tagihan, Entry, Pelanggan, Tunggakan, Rekap, Grafik, Pengaturan + Akun, Login, Operasional, Log Aktivitas, serta layar splash/error/offline/404 dan banner kunci) mengikuti prototipe yang disetujui: kartu biru dengan hero gradasi, tombol Entry melayang di tengah navigasi bawah, modal menjadi bottom-sheet, form tambah/ubah menjadi halaman penuh, mode terang & gelap. **Tanpa perubahan skema Firestore, query, logika bisnis, aturan status/tunggakan, maupun hak akses per peran** (hanya lapisan tampilan). Tambahan kecil yang murni tampilan: rekap tunggakan per tahun di halaman Tunggakan, pengelompokan Log Aktivitas per hari (Hari ini / Kemarin / tanggal), label peran Admin/Penagih/Warga menggantikan teks mentah, dan perbaikan teks (placeholder Kecamatan "cth: Klabang", teks peringatan Import Backup yang akurat). 139 unit test lulus |
| **1.6.6** | Agu 2026 | Bersihkan npm audit dari 15 → 2 kerentanan. 8 aman via `npm audit fix` (@babel/core, brace-expansion, js-yaml, protobufjs, undici, vite, websocket-driver — dev-tooling, tanpa breaking change). jspdf 2.5.2→4.2.1 (breaking, tapi menuntaskan dompurify sepenuhnya — 15 CVE hilang). exceljs TETAP di 4.4.0 setelah investigasi: sempat dicoba downgrade paksa ke 3.x untuk menutup uuid, tapi terbukti jalan buntu — setiap versi exceljs ≥3.5.0 tetap bergantung uuid rentan, dan downgrade ke 3.4.0 malah membuka 3 kerentanan baru (fast-csv, tmp) tanpa benar-benar menuntaskan uuid. exceljs 4.4.0 dikonfirmasi versi stabil terbaru yang tersedia. 2 kerentanan uuid tersisa (moderate) dibiarkan — fungsi rentannya (v3/v5/v6 dengan buffer eksternal) terbukti tidak dipakai exceljs. Diverifikasi lewat real-invocation smoke test (bukan cuma tsc/lint): generatePdfTagihan diekstrak dengan pdftotext untuk konfirmasi teks/nominal Rupiah terbaca benar, downloadExcelRekap diverifikasi lewat tulis-lalu-baca-ulang (round-trip) dengan ExcelJS sendiri untuk konfirmasi struktur sheet & isi sel valid. 131/131 test + 0 TS error + 0 ESLint + production build (clean install) tetap bersih |
| **1.6.5** | Agu 2026 | Fix build produksi Vercel gagal ("no exported member screen/fireEvent/waitFor") — @testing-library/dom (peer dependency @testing-library/react yang benar-benar menyediakan API itu) tidak pernah dideklarasikan eksplisit di package.json sejak RekapView.test.tsx ditulis (v1.6.1); kebetulan lolos di lingkungan dev karena tercecer ter-install sebagai dependency transitif, tapi gagal di clean-install produksi Vercel. Diverifikasi dengan mereplikasi persis kondisi Vercel (rm -rf node_modules, npm install --legacy-peer-deps) sebelum dan sesudah fix — pelajaran: sesi berikutnya yang menambah dependency test baru wajib diverifikasi lewat clean-install, bukan cuma di atas node_modules yang sudah ada |
| **1.6.4** | Agu 2026 | Update Next.js 16.2.12 → 16.3.1 (+ eslint-config-next diselaraskan ke 16.3.1). Alasan: performa build/dev (Turbopack disk-cache untuk next build, hingga 5,5x lebih cepat pada beberapa proyek; runtime App Router hingga 22% lebih banyak request tertangani) — bukan perbaikan bug mendesak, 16.2.12 sudah termasuk semua patch keamanan resmi Juli 2026. Diverifikasi menyeluruh sebelum bump: tidak ada breaking change terdokumentasi untuk lompatan minor ini (beda dari lompatan besar 15→16), AirKu tidak punya API routes/Server Actions/middleware sehingga tidak tersentuh mekanisme yang sempat dilaporkan bikin crash serverless function di 16.3.0. Efek samping: 4 kerentanan npm audit hilang (postcss, sharp, @babel/core, nanoid — dependency internal Next.js yang ikut terbarui), 131/131 test + 0 TS error + production build lokal (Turbopack) tetap bersih sebelum dan sesudah |
| **1.6.3** | Agu 2026 | Fix README: nama organisasi & lokasi salah — "PAM Al-Hikmah, Situbondo" diganti "HIPPAM Karang Sengon, Klabang - Bondowoso" (2 kemunculan: header proyek & bagian Lisensi). Murni dokumentasi — constants.ts (kecamatan/kabupaten) sudah benar sejak awal, tidak pernah ikut salah |
| **1.6.2** | Agu 2026 | Bersihkan 3 fungsi mati di firestore.rules (isViewer, isPenagih, isValidUser — yang terakhir ternyata duplikat persis isStaff, kemungkinan sisa refactor lama) — dikonfirmasi aman lewat penelusuran kode aplikasi menyeluruh: tidak ada satu pun tempat yang butuh pembedaan akses data murni-penagih/murni-viewer di level rules, semua pembedaan halus (mis. tombol "Tandai Lunas" di menu Entry/Tagihan admin-only, tapi terbuka untuk penagih di menu Tunggakan — desain yang disengaja) sudah ditangani di level UI/kode aplikasi. Tidak ada perubahan perilaku akses sama sekali |
| **1.6.1** | Agu 2026 | Fix modal Export Lainnya (Rekap) tidak muncul di viewport mobile — dirender inline alih-alih lewat ModalPortal, terjebak dalam containing block #app-shell (overflow:hidden), sehingga posisinya salah dan perlu discroll untuk ditemukan; fix nama file PDF invoice tagihan individual (menu Tagihan → Bagikan WA/Download) tidak konsisten antar pelanggan — sebelumnya mengandalkan tagihan.nomorTagihan yang pada sebagian data historis tidak selalu sesuai format baku, sekarang dibangun eksplisit dari field individual dengan format INVOICE-{bulan}-{tahun}-{nama}-{no sambungan} |
| **1.6.0** | Agu 2026 | Fitur baru: Export Rekap PDF & Excel dengan 3 cakupan (Bulan Ini, Tahunan — hanya tahun berdata, Keseluruhan — 3 tahun terakhir), tiap laporan multi-bulan berisi Ringkasan Per Bulan + Detail Per Pelanggan; ekstraksi logika join rekap ke buildRekapRows (helpers.ts) untuk dipakai ulang antara menu Rekap dan export; tambah dependency exceljs untuk Excel (dipilih atas xlsx/SheetJS karena xlsx punya 2 kerentanan high-severity tanpa perbaikan di npm) |
| **1.5.0** | Agu 2026 | Fix package-lock.json & header versi README yang tidak ikut ter-update di rilis sebelumnya; fitur baru: Nama Pelanggan wajib huruf besar (real-time saat mengetik + dipaksa saat tersimpan); tambah label log legacy (entry_iuran, UPDATE_TAGIHAN_STATUS) dari data sebelum v1.3.0; rombak retensi Log Aktivitas jadi murni berbasis usia 30 hari (hapus batas 500 entri) — akar masalah "auto-hapus tidak berfungsi" ternyata Firestore Rules melarang delete activityLog sama sekali (allow delete: if false), diperbaiki jadi delete diizinkan HANYA jika dokumen sudah >30 hari (dicek di rules/server, admin tetap tidak bisa hapus manual) |
| **1.4.3** | Agu 2026 | Fix label kotak ringkasan Tunggakan "Tagihan" + "X bulan" yang ambigu (terlihat seolah jumlah entitas sejajar dengan "Pelanggan" di sebelahnya) → diganti "Akumulasi Tunggak" agar jelas itu total gabungan bulan-tunggak dari semua pelanggan, bukan jumlah bulan kalender atau jumlah pelanggan. Angka tidak berubah, hanya label |
| **1.4.2** | Agu 2026 | Fix root cause klasifikasi Menunggak: activeBulan (bulan yang sedang dilihat di layar) salah dipakai sebagai pengganti "bulan sekarang" saat memanggil isMenunggak() di Tagihan, Rekap, dan Tunggakan — sehingga melihat bulan lampau (mis. Juni/Juli saat sekarang sudah Agustus) gagal mengenali tagihan yang belum bayar (baik sudah dientry maupun belum sama sekali) sebagai Menunggak. Sekarang semua pemanggilan memakai bulan sekarang sungguhan (getBulanTahunAktif) sebagai referensi, terpisah dari bulan yang sedang ditampilkan/dipilih pengguna |
| **1.4.1** | Agu 2026 | Fix batas tunggakan hardcode tgl 25 → dihitung dinamis per bulan (hari terakhir bulan − 1, termasuk Februari kabisat); fix klasifikasi Ditagih/Menunggak di menu Tagihan yang sebelumnya tidak ikut cek tanggal untuk tagihan yang sudah dientry; fix tanggal nonaktif/pindah tidak tersimpan saat status pelanggan tidak berubah (koreksi data tanpa ganti status); tambah label log aktivitas yang hilang (Entry Tagihan, Tandai Lunas, Lunas Tunggakan, Ubah Tarif, Ubah Alokasi Nomor, Logout) |
| **1.4.0** | Agu 2026 | Fix "Pelanggan Aktif" & menu Entry menampilkan pelanggan sebelum tanggal terdaftar mereka (Dashboard, Entry); fitur baru: tanggal terdaftar manual (koreksi data historis), tanggal nonaktif/pindah, dan reaktivasi non-permanen (berhenti-aktif kembali tidak dihitung tunggakan saat nonaktif); update Next.js 16.2.6 → 16.2.12 (patch keamanan) |
| **1.3.3** | Jul 2026 | Fix pelanggan baru tampil menunggak/belum-dientry untuk bulan sebelum terdaftar (Tagihan, Rekap, Beranda); sentralisasi logika periode terdaftar member; guard race condition saat data member belum selesai dimuat (Tunggakan, Rekap) |
| **1.3.2** | Jun 2026 | Fix hint teks Tagihan, fix export backup tidak terdownload |
| **1.3.1** | Jun 2026 | Fix email viewer, konsistensi BottomNav icon/teks |
| **1.3.0** | Jun 2026 | Status 3 tier (Lunas/Ditagih/Menunggak), mode pembayaran, nomor sambungan dropdown, alokasi nomor di Pengaturan, sistem versi otomatis |
| **1.2.0** | Jun 2026 | Role Viewer (warga), tarif flat/per m³ multi-blok, logika tunggakan tgl 25, virtual entries |
| **1.1.0** | Mei 2026 | Fix modal freeze, FAB fixed, hapus Sentry, Node.js 24 |
| **1.0.0** | Mei 2026 | Rilis awal production |

---

## Lisensi

Proyek internal HIPPAM Karang Sengon, Desa Karang Sengon.
Dikembangkan untuk keperluan administrasi iuran air desa.
