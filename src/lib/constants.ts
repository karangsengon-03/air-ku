export const APP_NAME = "AirKu";
/**
 * Versi app — dibaca otomatis dari package.json via next.config.ts.
 * Untuk update versi: cukup ubah "version" di package.json saja.
 *
 * Skema versi: MAJOR.MINOR.PATCH
 * - MAJOR: perubahan arsitektur besar / breaking change
 * - MINOR: fitur baru, penambahan menu, perubahan skema data
 * - PATCH: bugfix, perbaikan tampilan, tweak kecil
 */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "1.0.0";
export const APP_SUBTITLE = "Sistem Iuran Air Desa";

export const PESAN_TERKUNCI = "Aplikasi sedang dikunci. Data tidak diubah.";

export const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export const CURRENT_YEAR = new Date().getFullYear();
// Tahun dari 2024 sampai tahun sekarang +2 (misal 2026 → 2024, 2025, 2026, 2027, 2028)
export const YEARS = Array.from(
  { length: CURRENT_YEAR - 2024 + 3 },
  (_, i) => 2024 + i
);

export const DESA_INFO = {
  nama: "Desa Karang Sengon",
  kecamatan: "Kecamatan Klabang",
  kabupaten: "Kabupaten Bondowoso",
};

export const PAGE_TITLES: Record<string, string> = {
  dashboard: "Beranda",
  entry: "Entry Bayar",
  tagihan: "Tagihan",
  rekap: "Rekap",
  tunggakan: "Tunggakan",
  grafik: "Grafik",
  members: "Pelanggan",
  operasional: "Operasional",
  log: "Log Aktivitas",
  settings: "Pengaturan",
  accounts: "Manajemen Akun",
};

export const PAGE_ICONS: Record<string, string> = {
  dashboard: "home",
  entry: "clipboard-list",
  tagihan: "droplets",
  rekap: "folder-open",
  tunggakan: "alert-triangle",
  grafik: "bar-chart-2",
  members: "users",
  operasional: "wrench",
  log: "scroll-text",
  settings: "settings",
  accounts: "user-cog",
};

// QuickPay nominal presets (dalam ribuan rupiah)
export const QUICKPAY_PRESETS = [25, 27, 28, 30, 35, 40, 50];

// Export Rekap "Keseluruhan": dibatasi N tahun terakhir (disepakati admin,
// v1.5.0) demi menjaga PDF tidak jadi ratusan halaman dan file Excel tetap
// ringan dibuka, seiring data bertambah dari tahun ke tahun.
export const EXPORT_KESELURUHAN_TAHUN_TERAKHIR = 3;

// Periode tagihan dimulai pada tanggal ini setiap bulan (v1.8.0). Tanggal 1 sampai
// sebelum tanggal ini = fase belum-periode (pil "Belum Periode"). Batas MENUNGGAK TIDAK memakai konstanta
// ini: tetap dihitung dinamis oleh getBatasMenunggakTanggal() di helpers.ts.
export const TANGGAL_MULAI_PERIODE_TAGIHAN = 25;
