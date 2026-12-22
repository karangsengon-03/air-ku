import { AppSettings, BlokTarif, BlokSnapshot, Member, FirestoreTs, Tagihan, RekapRow } from "@/types";
import { Timestamp } from "firebase/firestore";
import { TANGGAL_MULAI_PERIODE_TAGIHAN } from "@/lib/constants";

// ─── Kalkulasi Tagihan ───────────────────────────────────────────────────────

export interface KalkulasiTagihan {
  pemakaian: number;
  subtotalBlok1: number;  // legacy compat (blok pertama)
  subtotalBlok2: number;  // legacy compat (blok kedua)
  subtotalPemakaian: number;
  total: number;
  blokDetail: BlokSnapshot[]; // detail per blok (multi-blok)
}

/** Ambil blokTarif dari settings — fallback ke legacy 2-blok jika tidak ada */
/** Tanggal hari ini "YYYY-MM-DD" menurut jam perangkat (toISOString memakai UTC → mundur sehari di pagi hari WIB). */
export function hariIniLokal(sekarang: Date = new Date()): string {
  const dua = (n: number) => String(n).padStart(2, "0");
  return `${sekarang.getFullYear()}-${dua(sekarang.getMonth() + 1)}-${dua(sekarang.getDate())}`;
}

export function getBlokTarif(settings: Pick<AppSettings, "hargaBlok1" | "batasBlok" | "hargaBlok2" | "blokTarif">): BlokTarif[] {
  if (settings.blokTarif && settings.blokTarif.length >= 1) {
    return settings.blokTarif;
  }
  // Legacy fallback — tipe per_m3 (perilaku lama)
  return [
    { batasAtas: settings.batasBlok, harga: settings.hargaBlok1, tipe: 'per_m3' as const },
    { batasAtas: null, harga: settings.hargaBlok2, tipe: 'per_m3' as const },
  ];
}

export function hitungTagihan(
  meterAwal: number,
  meterAkhir: number,
  settings: Pick<AppSettings, "abonemen" | "hargaBlok1" | "batasBlok" | "hargaBlok2" | "blokTarif">
): KalkulasiTagihan {
  const pemakaian = Math.max(0, meterAkhir - meterAwal);
  const blokTarif = getBlokTarif(settings);
  const { abonemen } = settings;

  const blokDetail: BlokSnapshot[] = [];
  let sisaPemakaian = pemakaian;
  let batasSebelumnya = 0;

  for (let i = 0; i < blokTarif.length; i++) {
    const blok = blokTarif[i];
    const isLast = i === blokTarif.length - 1;
    const tipe = blok.tipe ?? 'per_m3';

    if (tipe === 'flat') {
      // Blok flat: selalu kena harga tetap, tidak peduli pemakaian aktual
      // (selama pemakaian masuk range blok ini atau blok ini adalah satu-satunya)
      const kapasitasBlok = blok.batasAtas !== null ? blok.batasAtas - batasSebelumnya : Infinity;
      const pemakaianBlok = Math.min(sisaPemakaian, kapasitasBlok);
      // Flat: subtotal = harga tetap (tidak dikali pemakaian)
      // Hanya dikenakan jika pelanggan masuk ke blok ini (pemakaian > batasSebelumnya atau blok pertama)
      const masukBlok = i === 0 || sisaPemakaian > 0;
      const subtotal = masukBlok ? blok.harga : 0;
      blokDetail.push({ batasAtas: blok.batasAtas, harga: blok.harga, tipe, subtotal });
      sisaPemakaian -= pemakaianBlok > 0 ? pemakaianBlok : 0;
      if (blok.batasAtas !== null) batasSebelumnya = blok.batasAtas;
      continue;
    }

    // Tipe per_m3 (default)
    if (sisaPemakaian <= 0) {
      blokDetail.push({ batasAtas: blok.batasAtas, harga: blok.harga, tipe, subtotal: 0 });
      continue;
    }

    let pemakaianBlok: number;
    if (isLast || blok.batasAtas === null) {
      pemakaianBlok = sisaPemakaian;
    } else {
      const kapasitasBlok = blok.batasAtas - batasSebelumnya;
      pemakaianBlok = Math.min(sisaPemakaian, kapasitasBlok);
    }

    const subtotal = pemakaianBlok * blok.harga;
    blokDetail.push({ batasAtas: blok.batasAtas, harga: blok.harga, tipe, subtotal });
    sisaPemakaian -= pemakaianBlok;
    if (blok.batasAtas !== null) batasSebelumnya = blok.batasAtas;
  }

  const subtotalPemakaian = blokDetail.reduce((s, b) => s + b.subtotal, 0);
  const subtotalBlok1 = blokDetail[0]?.subtotal ?? 0;
  const subtotalBlok2 = blokDetail[1]?.subtotal ?? 0;
  const total = abonemen + subtotalPemakaian;

  return { pemakaian, subtotalBlok1, subtotalBlok2, subtotalPemakaian, total, blokDetail };
}

// ─── Format Helpers ──────────────────────────────────────────────────────────

export function formatRp(amount: number): string {
  return "Rp " + amount.toLocaleString("id-ID");
}

export function formatM3(value: number): string {
  return value.toLocaleString("id-ID") + " m³";
}

export function formatTanggal(ts: unknown): string {
  if (!ts) return "-";
  try {
    let date: Date;
    if (ts instanceof Timestamp) {
      date = ts.toDate();
    } else if (ts instanceof Date) {
      date = ts;
    } else if (typeof ts === "object" && ts !== null && "seconds" in ts) {
      date = new Timestamp((ts as { seconds: number }).seconds, 0).toDate();
    } else {
      return "-";
    }
    // #23 Fix: month 'short' → 'long' agar output "15 Januari 2025"
    return date.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  } catch {
    return "-";
  }
}

/** Format tanggal resmi lengkap: "Senin, 15 Januari 2025" */
export function formatTanggalResmi(ts: unknown): string {
  if (!ts) return "-";
  try {
    let date: Date;
    if (ts instanceof Timestamp) {
      date = ts.toDate();
    } else if (ts instanceof Date) {
      date = ts;
    } else if (typeof ts === "object" && ts !== null && "seconds" in ts) {
      date = new Timestamp((ts as { seconds: number }).seconds, 0).toDate();
    } else {
      return "-";
    }
    return date.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return "-";
  }
}

/** Format waktu relatif: "3 hari yang lalu", "2 jam yang lalu" */
export function formatWaktuRelatif(ts: unknown): string {
  if (!ts) return "-";
  try {
    let date: Date;
    if (ts instanceof Timestamp) {
      date = ts.toDate();
    } else if (ts instanceof Date) {
      date = ts;
    } else if (typeof ts === "object" && ts !== null && "seconds" in ts) {
      date = new Timestamp((ts as { seconds: number }).seconds, 0).toDate();
    } else {
      return "-";
    }
    const rtf = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });
    const diffMs = date.getTime() - Date.now();
    const diffSec = Math.round(diffMs / 1000);
    const diffMin = Math.round(diffSec / 60);
    const diffHour = Math.round(diffMin / 60);
    const diffDay = Math.round(diffHour / 24);
    const diffWeek = Math.round(diffDay / 7);
    const diffMonth = Math.round(diffDay / 30);
    const diffYear = Math.round(diffDay / 365);

    if (Math.abs(diffSec) < 60)   return rtf.format(diffSec, "second");
    if (Math.abs(diffMin) < 60)   return rtf.format(diffMin, "minute");
    if (Math.abs(diffHour) < 24)  return rtf.format(diffHour, "hour");
    if (Math.abs(diffDay) < 7)    return rtf.format(diffDay, "day");
    if (Math.abs(diffWeek) < 5)   return rtf.format(diffWeek, "week");
    if (Math.abs(diffMonth) < 12) return rtf.format(diffMonth, "month");
    return rtf.format(diffYear, "year");
  } catch {
    return "-";
  }
}

/** Format bulan dan tahun saja: "Januari 2025" */
export function formatTahunBulan(ts: unknown): string {
  if (!ts) return "-";
  try {
    let date: Date;
    if (ts instanceof Timestamp) {
      date = ts.toDate();
    } else if (ts instanceof Date) {
      date = ts;
    } else if (typeof ts === "object" && ts !== null && "seconds" in ts) {
      date = new Timestamp((ts as { seconds: number }).seconds, 0).toDate();
    } else {
      return "-";
    }
    return date.toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });
  } catch {
    return "-";
  }
}

export function formatTanggalPanjang(ts: unknown): string {
  if (!ts) return "-";
  try {
    let date: Date;
    if (ts instanceof Timestamp) {
      date = ts.toDate();
    } else if (ts instanceof Date) {
      date = ts;
    } else if (typeof ts === "object" && ts !== null && "seconds" in ts) {
      date = new Timestamp((ts as { seconds: number }).seconds, 0).toDate();
    } else {
      return "-";
    }
    return date.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return "-";
  }
}

// ─── Status Tagihan 3 Tier ────────────────────────────────────────────────────

export type StatusTier = 'lunas' | 'ditagih' | 'menunggak';

/**
 * Tentukan status tagihan 3 tier secara konsisten di semua menu.
 * - lunas: sudah bayar
 * - ditagih: ada dokumen Firestore, status belum (sudah dientry tapi belum bayar)
 * - menunggak: tidak ada dokumen / virtual (belum dientry sama sekali)
 */
export function getStatusTagihan(
  status: 'lunas' | 'belum',
  isVirtual: boolean,
): StatusTier {
  if (status === 'lunas') return 'lunas';
  if (isVirtual) return 'menunggak';
  return 'ditagih';
}

export const STATUS_TIER_LABEL: Record<StatusTier, string> = {
  lunas: 'Lunas',
  ditagih: 'Ditagih',
  menunggak: 'Menunggak',
};

export const STATUS_TIER_COLOR: Record<StatusTier, string> = {
  lunas: 'var(--color-lunas)',
  ditagih: 'var(--color-tunggakan)',
  menunggak: 'var(--color-belum)',
};

export const STATUS_TIER_BG: Record<StatusTier, string> = {
  lunas: 'rgba(21,128,61,0.12)',
  ditagih: 'rgba(202,138,4,0.12)',
  menunggak: 'rgba(185,28,28,0.12)',
};



/**
 * Ambil jumlah hari dalam satu bulan tertentu (28–31), termasuk penanganan
 * tahun kabisat untuk Februari secara otomatis lewat trik `new Date(tahun,
 * bulan, 0)` (hari ke-0 bulan berikutnya = hari terakhir bulan ini).
 *
 * bulan: 1–12 (bukan 0-indexed, mengikuti konvensi bulan di seluruh file ini)
 */
export function getJumlahHariDalamBulan(bulan: number, tahun: number): number {
  return new Date(tahun, bulan, 0).getDate();
}

/**
 * Ambil tanggal batas mulai Menunggak untuk suatu bulan/tahun.
 *
 * Aturan (dikonfirmasi oleh admin, v1.4.1): batas menunggak dimulai pada
 * (hari terakhir bulan − 1), berlaku sama untuk semua bulan termasuk
 * Februari kabisat/non-kabisat. Ini otomatis menghasilkan:
 * - Bulan 31 hari (Jan, Mar, Mei, Jul, Ags, Okt, Des) → aman s/d tgl 29,
 *   menunggak mulai tgl 30.
 * - Bulan 30 hari (Apr, Jun, Sep, Nov) → aman s/d tgl 28, menunggak mulai
 *   tgl 29.
 * - Februari 28 hari → aman s/d tgl 26, menunggak mulai tgl 27.
 * - Februari 29 hari (kabisat) → aman s/d tgl 27, menunggak mulai tgl 28.
 *
 * INI SATU-SATUNYA TEMPAT batas tanggal menunggak dihitung. Jangan hardcode
 * angka tanggal (mis. `>= 25` atau `>= 28`) di tempat lain — panggil fungsi
 * ini atau isMenunggak() di bawah.
 */
export function getBatasMenunggakTanggal(bulan: number, tahun: number): number {
  return getJumlahHariDalamBulan(bulan, tahun) - 1;
}

/**
 * Cek apakah tagihan yang belum bayar sudah melewati batas aman pembayaran
 * bulan tersebut. Dipakai konsisten di semua menu: Tagihan, Rekap, Tunggakan,
 * Dashboard, dan getTagihanBelumBayarSebelumBulanIni (db.ts).
 *
 * Logika:
 * - Bulan sebelum bulan aktif → selalu menunggak
 * - Bulan aktif → menunggak jika tanggal hari ini ≥ batas menunggak bulan itu
 *   (lihat getBatasMenunggakTanggal untuk rincian per-bulan)
 * - Bulan setelah bulan aktif → belum menunggak (belum waktunya ditagih)
 */
export function isMenunggak(
  tagihanBulan: number,
  tagihanTahun: number,
  bulanAktif: number,
  tahunAktif: number
): boolean {
  if (tagihanTahun < tahunAktif) return true;
  if (tagihanTahun === tahunAktif && tagihanBulan < bulanAktif) return true;
  if (tagihanTahun === tahunAktif && tagihanBulan === bulanAktif) {
    const batas = getBatasMenunggakTanggal(tagihanBulan, tagihanTahun);
    return new Date().getDate() >= batas;
  }
  return false;
}

// ─── Periode Tagihan (v1.8.0) ────────────────────────────────────────────────

/**
 * Fase sebuah bulan tagihan dilihat dari hari ini:
 * - 'belum-periode': periode tagihan belum dimulai (tgl 1 s/d sebelum
 *   TANGGAL_MULAI_PERIODE_TAGIHAN pada bulan berjalan, atau bulan depan).
 * - 'periode': periode tagihan berjalan (mulai TANGGAL_MULAI_PERIODE_TAGIHAN
 *   sampai sebelum batas Menunggak).
 * - 'lewat-batas': sudah lewat batas bayar (bulan lampau selalu begini).
 */
export type FasePeriode = 'belum-periode' | 'periode' | 'lewat-batas';

/**
 * Fase periode tagihan untuk (bulan, tahun), dilihat dari hari ini.
 *
 * bulanAktif/tahunAktif = bulan/tahun HARI INI (bukan bulan yang sedang dilihat),
 * sama seperti parameter isMenunggak(). hariIni bisa disuntik agar mudah diuji.
 *
 * Aturan: bulan lampau → 'lewat-batas'; bulan depan → 'belum-periode'; bulan yang
 * sama: hariIni ≥ getBatasMenunggakTanggal() → 'lewat-batas'; selain itu
 * hariIni ≥ TANGGAL_MULAI_PERIODE_TAGIHAN → 'periode'; selain itu 'belum-periode'.
 *
 * INVARIAN (diuji): fase === 'lewat-batas' ⇔ isMenunggak(...) untuk semua hari.
 * Batas Menunggak TETAP milik getBatasMenunggakTanggal() — jangan hardcode tanggal.
 */
export function getFasePeriodeTagihan(
  bulan: number,
  tahun: number,
  bulanAktif: number,
  tahunAktif: number,
  hariIni: number = new Date().getDate()
): FasePeriode {
  if (tahun < tahunAktif || (tahun === tahunAktif && bulan < bulanAktif)) return 'lewat-batas';
  if (tahun > tahunAktif || (tahun === tahunAktif && bulan > bulanAktif)) return 'belum-periode';
  if (hariIni >= getBatasMenunggakTanggal(bulan, tahun)) return 'lewat-batas';
  if (hariIni >= TANGGAL_MULAI_PERIODE_TAGIHAN) return 'periode';
  return 'belum-periode';
}

/**
 * Status yang DITAMPILKAN untuk satu pelanggan pada satu bulan — SATU-SATUNYA sumber
 * label status di semua halaman (matriks SPEC v1.8.0 §4.3):
 *
 * | dokumen        | fase                    | tier      | label               | penanda       |
 * | ada, lunas     | apa pun                 | lunas     | Lunas               | —             |
 * | ada, belum     | belum-periode / periode | ditagih   | Ditagih             | —             |
 * | ada, belum     | lewat-batas             | menunggak | Menunggak           | —             |
 * | tidak ada      | belum-periode           | netral    | Belum Periode       | —             |
 * | tidak ada      | periode                 | ditagih   | Perlu Dientry       | —             |
 * | tidak ada      | lewat-batas             | menunggak | Menunggak           | Perlu Dientry |
 *
 * Label netral dipendekkan dari "Belum Masuk Periode" jadi "Belum Periode" (keputusan pemilik
 * 2026-10-14) agar muat di baris Entry pada layar 390px.
 *
 * status: status dokumen (tagihan virtual = 'belum'). 'lunas' selalu menang —
 * tercatat bayar berlaku kapan pun, juga sebelum periode.
 */
export function getStatusTampil(
  status: 'lunas' | 'belum',
  adaDokumen: boolean,
  fase: FasePeriode
): { tier: 'lunas' | 'ditagih' | 'menunggak' | 'netral'; label: string; penanda?: 'Perlu Dientry' } {
  if (status === 'lunas') return { tier: 'lunas', label: STATUS_TIER_LABEL.lunas };
  if (adaDokumen) {
    return fase === 'lewat-batas'
      ? { tier: 'menunggak', label: STATUS_TIER_LABEL.menunggak }
      : { tier: 'ditagih', label: STATUS_TIER_LABEL.ditagih };
  }
  if (fase === 'belum-periode') return { tier: 'netral', label: 'Belum Periode' };
  if (fase === 'periode') return { tier: 'ditagih', label: 'Perlu Dientry' };
  return { tier: 'menunggak', label: STATUS_TIER_LABEL.menunggak, penanda: 'Perlu Dientry' };
}

// ─── Periode Terdaftar Member (Sumber Kebenaran Tunggal) ─────────────────────

/**
 * Konversi satu field FirestoreTs jadi Date murni, atau null jika kosong/tidak
 * valid (mis. FieldValue yang belum ter-resolve server). Dipakai sebagai basis
 * untuk parseBulanTahun (logika bisnis) dan toDateInputValue (form <input type="date">).
 */
function firestoreTsToDate(value: FirestoreTs): Date | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  if (typeof value === "object" && "seconds" in value) {
    return new Date((value as { seconds: number }).seconds * 1000);
  }
  return null; // FieldValue (serverTimestamp() yang belum resolve) atau bentuk lain
}

/**
 * Format FirestoreTs jadi string "YYYY-MM-DD" untuk default value <input type="date">.
 * Return string kosong jika tidak ada/tidak valid — biarkan input kosong, bukan
 * menampilkan tanggal keliru.
 */
export function toDateInputValue(value: FirestoreTs): string {
  const date = firestoreTsToDate(value);
  if (!date) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Parse satu field FirestoreTs jadi {bulan, tahun}. Helper internal — jangan
 * dipanggil langsung dari komponen, pakai getMemberStartPeriode/getMemberEndPeriode.
 */
function parseBulanTahun(value: FirestoreTs): { bulan: number; tahun: number } | null {
  const date = firestoreTsToDate(value);
  if (!date) return null;
  return { bulan: date.getMonth() + 1, tahun: date.getFullYear() };
}

/**
 * Ambil bulan & tahun mulai periode aktif member SAAT INI. Prioritas:
 * 1. tanggalTerdaftar (field baru, bisa diisi/diedit manual oleh admin)
 * 2. createdAt (fallback untuk data lama yang belum punya tanggalTerdaftar)
 * Return null jika keduanya tidak ada/tidak valid — konsumen fungsi ini harus
 * menganggap null berarti "tidak ada batas, loloskan".
 *
 * INI SATU-SATUNYA TEMPAT parsing tanggal mulai member dilakukan. Jangan
 * duplikasi logic ini di komponen lain — panggil fungsi ini atau
 * isMemberTerdaftarSaatPeriode.
 */
export function getMemberStartPeriode(
  member: Pick<Member, "tanggalTerdaftar" | "createdAt">
): { bulan: number; tahun: number } | null {
  return parseBulanTahun(member.tanggalTerdaftar) ?? parseBulanTahun(member.createdAt);
}

/**
 * Ambil bulan & tahun member berhenti (tanggalNonaktif), jika ada. Return null
 * jika member masih aktif atau tidak punya tanggal nonaktif tercatat (data
 * lama) — konsumen harus menganggap null berarti "tidak ada batas atas".
 */
export function getMemberEndPeriode(
  member: Pick<Member, "tanggalNonaktif">
): { bulan: number; tahun: number } | null {
  return parseBulanTahun(member.tanggalNonaktif);
}

/**
 * Cek apakah member sudah terdaftar DAN belum berhenti pada bulan/tahun
 * tertentu — dipakai untuk memastikan pelanggan baru tidak dianggap
 * menunggak / belum-dientry untuk bulan-bulan SEBELUM dia terdaftar, dan
 * pelanggan yang sudah berhenti tidak dianggap menunggak untuk bulan-bulan
 * SETELAH dia nonaktif. Konsisten di semua menu (Entry, Tagihan, Rekap,
 * Beranda, Tunggakan).
 *
 * Jika member tidak punya tanggalTerdaftar/createdAt (data lama), selalu
 * return true untuk syarat batas bawah — tidak ada cukup informasi untuk
 * membatasi, jadi perilaku default aman adalah memperlakukannya seperti
 * member yang sudah lama terdaftar.
 */
export function isMemberTerdaftarSaatPeriode(
  member: Pick<Member, "tanggalTerdaftar" | "createdAt" | "tanggalNonaktif" | "periodeNonaktif">,
  bulan: number,
  tahun: number
): boolean {
  const start = getMemberStartPeriode(member);
  if (start) {
    if (tahun < start.tahun) return false;
    if (tahun === start.tahun && bulan < start.bulan) return false;
  }

  const end = getMemberEndPeriode(member);
  if (end) {
    if (tahun > end.tahun) return false;
    if (tahun === end.tahun && bulan > end.bulan) return false;
  }

  const indeks = tahun * 12 + bulan;
  return !(member.periodeNonaktif ?? []).some((p) => {
    const mulai = parseBulanTahun(p.mulai);
    const selesai = parseBulanTahun(p.selesai);
    return !!mulai && !!selesai && indeks > mulai.tahun * 12 + mulai.bulan && indeks < selesai.tahun * 12 + selesai.bulan;
  });
}



// ─── Riwayat Bulan Pelanggan (v1.8.0 Tahap 2) ────────────────────────────────

/** Satu baris riwayat tagihan pelanggan di Detail Pelanggan (dokumen nyata atau bulan tanpa dokumen). */
export interface RiwayatBulanRow {
  /** Kunci unik baris: id dokumen, atau `virtual-<tahun>-<bulan>` untuk bulan tanpa dokumen. */
  kunci: string;
  bulan: number;
  tahun: number;
  /** false = baris turunan UI (bulan tanpa dokumen tagihan; nominal Rp 0). */
  adaDokumen: boolean;
  /** Dokumen dengan meter 0 → 0 (iuran rata / pemakaian 0 m³). Selalu false bila tanpa dokumen. */
  iuranRata: boolean;
  pemakaian: number;
  total: number;
  fase: FasePeriode;
  /** Hasil getStatusTampil (matriks SPEC v1.8.0 §4.3) — SATU-SATUNYA sumber pil & penanda. */
  status: ReturnType<typeof getStatusTampil>;
}

/**
 * Susun riwayat bulanan satu pelanggan untuk Detail Pelanggan (FUNGSI MURNI; tanpa query baru).
 *
 * - Pelanggan AKTIF: memuat SEMUA bulan dari bulan terdaftar (getMemberStartPeriode, sama seperti
 *   TunggakanView; tanpa tanggal terdaftar → mulai dari bulan berjalan) sampai bulan berjalan,
 *   dengan syarat isMemberTerdaftarSaatPeriode. Bulan tanpa dokumen menjadi baris turunan (Rp 0).
 * - Pelanggan non-aktif/pindah: hanya dokumen nyata. Halaman Tunggakan/Tagihan/Dashboard hanya
 *   menghitung pelanggan aktif; baris turunan "Menunggak" di sini akan bertentangan dengan halaman itu.
 * - Dokumen nyata TIDAK PERNAH disembunyikan, walau bulannya di luar rentang (mis. entry lebih awal
 *   untuk bulan depan, atau tanggal terdaftar diedit belakangan).
 * - Urutan: terbaru di atas. Pil/penanda dari getStatusTampil + getFasePeriodeTagihan.
 *
 * bulanAktif/tahunAktif = bulan/tahun HARI INI (sama seperti isMenunggak); hariIni boleh disuntik agar mudah diuji.
 */
export function susunRiwayatBulan(
  member: Pick<Member, "status" | "tanggalTerdaftar" | "createdAt" | "tanggalNonaktif" | "periodeNonaktif">,
  dokumen: Tagihan[],
  bulanAktif: number,
  tahunAktif: number,
  hariIni: number = new Date().getDate()
): RiwayatBulanRow[] {
  // Indeks bulan absolut = tahun * 12 + (bulan - 1) agar mudah diiterasi dan diurutkan.
  const idx = (bulan: number, tahun: number) => tahun * 12 + (bulan - 1);

  const dokumenPerBulan = new Map<number, Tagihan[]>();
  for (const t of dokumen) {
    const k = idx(t.bulan, t.tahun);
    const daftar = dokumenPerBulan.get(k);
    if (daftar) daftar.push(t);
    else dokumenPerBulan.set(k, [t]);
  }

  const bulanTanpaDokumen = new Set<number>();
  if (member.status === "aktif") {
    const start = getMemberStartPeriode(member);
    const mulai = idx(start?.bulan ?? bulanAktif, start?.tahun ?? tahunAktif);
    const akhir = idx(bulanAktif, tahunAktif);
    for (let k = mulai; k <= akhir; k++) {
      const bulan = (k % 12) + 1;
      const tahun = Math.floor(k / 12);
      if (isMemberTerdaftarSaatPeriode(member, bulan, tahun)) bulanTanpaDokumen.add(k);
    }
  }

  const semuaBulan = Array.from(new Set([...bulanTanpaDokumen, ...dokumenPerBulan.keys()])).sort((a, b) => b - a);

  const hasil: RiwayatBulanRow[] = [];
  for (const k of semuaBulan) {
    const bulan = (k % 12) + 1;
    const tahun = Math.floor(k / 12);
    const fase = getFasePeriodeTagihan(bulan, tahun, bulanAktif, tahunAktif, hariIni);
    const daftar = dokumenPerBulan.get(k);
    if (daftar && daftar.length > 0) {
      daftar.forEach((t, i) => {
        hasil.push({
          kunci: t.id ?? `dok-${tahun}-${bulan}-${i}`,
          bulan, tahun,
          adaDokumen: true,
          iuranRata: t.meterAwal === 0 && t.meterAkhir === 0,
          pemakaian: t.pemakaian,
          total: t.total,
          fase,
          status: getStatusTampil(t.status, true, fase),
        });
      });
    } else {
      hasil.push({
        kunci: `virtual-${tahun}-${bulan}`,
        bulan, tahun,
        adaDokumen: false,
        iuranRata: false,
        pemakaian: 0,
        total: 0,
        fase,
        status: getStatusTampil("belum", false, fase),
      });
    }
  }
  return hasil;
}

/**
 * Bangun daftar RekapRow untuk satu bulan/tahun.
 *
 * - SEMUA dokumen tagihan bulan itu ikut, apa pun status pelanggannya sekarang: uang yang sudah diterima
 *   dari pelanggan yang kemudian nonaktif/pindah tidak boleh hilang dari rekap.
 * - Pelanggan aktif tanpa dokumen menjadi baris `tanpaDokumen` (Rp 0) dengan fase periodenya.
 *
 * bulanSekarang/tahunSekarang WAJIB bulan sungguhan saat ini (dari getBulanTahunAktif()), bukan bulan
 * yang sedang diproses dalam loop — sama seperti kontrak isMenunggak().
 */
export function buildRekapRows(
  tagihan: Tagihan[],
  members: Member[],
  bulan: number,
  tahun: number,
  bulanSekarang: number,
  tahunSekarang: number
): RekapRow[] {
  const perMember = new Map<string, Tagihan[]>();
  for (const t of tagihan) {
    const daftar = perMember.get(t.memberId);
    if (daftar) daftar.push(t);
    else perMember.set(t.memberId, [t]);
  }

  const barisDokumen = (t: Tagihan): RekapRow => ({
    nama: t.memberNama,
    nomorSambungan: t.memberNomorSambungan,
    dusun: t.memberDusun,
    rt: t.memberRT,
    pemakaian: t.pemakaian,
    total: t.total,
    status: t.status,
    bulan: t.bulan,
    tahun: t.tahun,
    menunggak: t.status === "belum" && isMenunggak(t.bulan, t.tahun, bulanSekarang, tahunSekarang),
  });

  const rows: RekapRow[] = [];
  for (const m of members) {
    const dokumen = perMember.get(m.id!);
    if (dokumen) {
      rows.push(...dokumen.map(barisDokumen));
      perMember.delete(m.id!);
    } else if (m.status === "aktif" && isMemberTerdaftarSaatPeriode(m, bulan, tahun)) {
      rows.push({
        nama: m.nama,
        nomorSambungan: m.nomorSambungan,
        dusun: m.dusun ?? "",
        rt: m.rt ?? "",
        pemakaian: 0,
        total: 0,
        status: "belum",
        bulan,
        tahun,
        menunggak: isMenunggak(bulan, tahun, bulanSekarang, tahunSekarang),
        tanpaDokumen: true,
        fase: getFasePeriodeTagihan(bulan, tahun, bulanSekarang, tahunSekarang),
      });
    }
  }
  // Dokumen yang pelanggannya tidak ada di daftar tetap dihitung.
  for (const sisa of perMember.values()) rows.push(...sisa.map(barisDokumen));
  return rows;
}

// ─── Nomor Sambungan ─────────────────────────────────────────────────────────

/**
 * Format nomor sambungan dengan leading zero auto-adjust.
 * Digit ditentukan oleh nomorAkhir (batas alokasi) agar konsisten.
 * Minimal 3 digit. Contoh: nomorAkhir=100 → "001","010","100"
 * nomorAkhir=1000 → "0001","0010","1000"
 */
export function formatNomorSambungan(n: number, nomorAkhir: number): string {
  const digits = Math.max(String(nomorAkhir).length, 3);
  return String(n).padStart(digits, "0");
}

/**
 * Generate daftar semua nomor sambungan dari 1 s/d nomorAkhir.
 */
export function generateNomorList(nomorAkhir: number): string[] {
  const result: string[] = [];
  for (let i = 1; i <= nomorAkhir; i++) {
    result.push(formatNomorSambungan(i, nomorAkhir));
  }
  return result;
}

export function getBulanTahunAktif(): { bulan: number; tahun: number } {
  const now = new Date();
  return { bulan: now.getMonth() + 1, tahun: now.getFullYear() };
}

// ─── Nomor Tagihan ───────────────────────────────────────────────────────────

export function buildNomorTagihan(
  tahun: number,
  bulan: number,
  urutan: number,
  namaMember: string
): string {
  const bulanStr = String(bulan).padStart(2, "0");
  const urutanStr = String(urutan).padStart(3, "0");
  // ambil nama tanpa spasi, max 10 karakter, uppercase
  const namaSlug = namaMember
    .replace(/\s+/g, "")
    .toUpperCase()
    .slice(0, 10);
  return `TAG-${tahun}-${bulanStr}-${urutanStr}-${namaSlug}`;
}
