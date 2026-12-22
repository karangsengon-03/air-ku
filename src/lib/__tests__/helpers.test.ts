// src/lib/__tests__/helpers.test.ts
// Unit test untuk semua fungsi di lib/helpers.ts
// Jalankan: npm test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Timestamp } from "firebase/firestore";
import {
  formatRp,
  formatM3,
  formatTanggal,
  formatTanggalResmi,
  formatTahunBulan,
  formatWaktuRelatif,
  hitungTagihan,
  buildNomorTagihan,
  getBulanTahunAktif,
  isMenunggak,
  getBatasMenunggakTanggal,
  getJumlahHariDalamBulan,
  getMemberStartPeriode,
  getMemberEndPeriode,
  isMemberTerdaftarSaatPeriode,
  buildRekapRows,
  toDateInputValue,
  getFasePeriodeTagihan,
  getStatusTampil,
  susunRiwayatBulan,
  type FasePeriode,
} from "../helpers";
import { TANGGAL_MULAI_PERIODE_TAGIHAN } from "../constants";
import type { Member, Tagihan } from "../../types";

// ─── Mock firebase/firestore ─────────────────────────────────────────────────
// helpers.ts import Timestamp dari firebase/firestore — kita mock agar test
// tidak butuh koneksi Firebase sama sekali.
vi.mock("firebase/firestore", () => {
  class Timestamp {
    seconds: number;
    nanoseconds: number;
    constructor(seconds: number, nanoseconds: number) {
      this.seconds = seconds;
      this.nanoseconds = nanoseconds;
    }
    toDate() {
      return new Date(this.seconds * 1000);
    }
    static fromDate(date: Date) {
      return new Timestamp(Math.floor(date.getTime() / 1000), 0);
    }
  }
  return { Timestamp };
});

// ─── Re-import setelah mock aktif ────────────────────────────────────────────
// Import ulang harus dilakukan setelah vi.mock() agar mock sudah terdaftar.
// Vitest secara otomatis hoist vi.mock() ke atas, jadi import di atas sudah aman.

// ─── Helpers untuk buat Timestamp-like object ────────────────────────────────
function makeTimestampLike(date: Date) {
  return { seconds: Math.floor(date.getTime() / 1000) };
}

// ─── formatRp ────────────────────────────────────────────────────────────────
describe("formatRp", () => {
  it("memformat angka bulat", () => {
    expect(formatRp(150000)).toBe("Rp 150.000");
  });

  it("memformat nol", () => {
    expect(formatRp(0)).toBe("Rp 0");
  });

  it("memformat angka besar", () => {
    expect(formatRp(1000000)).toBe("Rp 1.000.000");
  });

  it("memformat angka kecil", () => {
    expect(formatRp(5000)).toBe("Rp 5.000");
  });
});

// ─── formatM3 ────────────────────────────────────────────────────────────────
describe("formatM3", () => {
  it("memformat nilai m³ dengan benar", () => {
    expect(formatM3(15)).toBe("15 m³");
  });

  it("memformat nol", () => {
    expect(formatM3(0)).toBe("0 m³");
  });

  it("memformat nilai besar dengan separator", () => {
    // 1000 → "1.000 m³" (id-ID locale)
    expect(formatM3(1000)).toBe("1.000 m³");
  });
});

// ─── formatTanggal ───────────────────────────────────────────────────────────
describe("formatTanggal", () => {
  it("memformat Date object ke format Indonesia", () => {
    // 15 Januari 2025
    const date = new Date(2025, 0, 15); // bulan 0-indexed
    const result = formatTanggal(date);
    expect(result).toContain("Januari");
    expect(result).toContain("2025");
    expect(result).toContain("15");
  });

  it("memformat Timestamp-like object", () => {
    const date = new Date(2025, 0, 15);
    const ts = makeTimestampLike(date);
    const result = formatTanggal(ts);
    expect(result).toContain("Januari");
    expect(result).toContain("2025");
  });

  it("mengembalikan '-' untuk nilai null", () => {
    expect(formatTanggal(null)).toBe("-");
  });

  it("mengembalikan '-' untuk nilai undefined", () => {
    expect(formatTanggal(undefined)).toBe("-");
  });

  it("mengembalikan '-' untuk string (tipe tidak valid)", () => {
    expect(formatTanggal("2025-01-15")).toBe("-");
  });

  it("menggunakan nama bulan panjang (bukan singkatan)", () => {
    const date = new Date(2025, 2, 1); // Maret
    const result = formatTanggal(date);
    // Harus "Maret" bukan "Mar"
    expect(result).toContain("Maret");
    expect(result).not.toContain("Mar ");
  });
});

// ─── formatTanggalResmi ──────────────────────────────────────────────────────
describe("formatTanggalResmi", () => {
  it("menyertakan nama hari", () => {
    // 15 Januari 2025 adalah Rabu
    const date = new Date(2025, 0, 15);
    const result = formatTanggalResmi(date);
    expect(result).toContain("Rabu");
    expect(result).toContain("Januari");
    expect(result).toContain("2025");
  });

  it("mengembalikan '-' untuk nilai null", () => {
    expect(formatTanggalResmi(null)).toBe("-");
  });
});

// ─── formatTahunBulan ────────────────────────────────────────────────────────
describe("formatTahunBulan", () => {
  it("menghasilkan format 'Bulan Tahun'", () => {
    const date = new Date(2025, 0, 15); // Januari 2025
    const result = formatTahunBulan(date);
    expect(result).toContain("Januari");
    expect(result).toContain("2025");
    // Tidak menyertakan tanggal
    expect(result).not.toContain("15");
  });

  it("mengembalikan '-' untuk nilai null", () => {
    expect(formatTahunBulan(null)).toBe("-");
  });
});

// ─── formatWaktuRelatif ──────────────────────────────────────────────────────
describe("formatWaktuRelatif", () => {
  beforeEach(() => {
    // Freeze waktu ke 2025-06-01 12:00:00 UTC
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2025-06-01T12:00:00Z"));
  });

  it("mengembalikan waktu relatif untuk kemarin", () => {
    const kemarin = new Date("2025-05-31T12:00:00Z");
    const result = formatWaktuRelatif(kemarin);
    // "kemarin" atau "1 hari yang lalu"
    expect(result).toMatch(/kemarin|hari/i);
  });

  it("mengembalikan waktu relatif untuk 3 hari lalu", () => {
    const date = new Date("2025-05-29T12:00:00Z");
    const result = formatWaktuRelatif(date);
    expect(result).toContain("hari");
  });

  it("mengembalikan '-' untuk nilai null", () => {
    expect(formatWaktuRelatif(null)).toBe("-");
  });

  it("menggunakan Timestamp-like object", () => {
    const date = new Date("2025-05-29T12:00:00Z");
    const ts = makeTimestampLike(date);
    const result = formatWaktuRelatif(ts);
    expect(result).not.toBe("-");
  });
});

// ─── hitungTagihan ───────────────────────────────────────────────────────────
describe("hitungTagihan", () => {
  const settingsDefault = {
    abonemen: 5000,
    hargaBlok1: 2000,
    batasBlok: 10,
    hargaBlok2: 3000,
    blokTarif: [
      { batasAtas: 10, harga: 2000, tipe: "per_m3" as const },
      { batasAtas: null, harga: 3000, tipe: "per_m3" as const },
    ],
  };

  it("menghitung tagihan di bawah batas blok 1 (pemakaian = 5 m³)", () => {
    // 5 m³ × Rp2000 = Rp10.000 + abonemen Rp5.000 = Rp15.000
    const result = hitungTagihan(100, 105, settingsDefault);
    expect(result.pemakaian).toBe(5);
    expect(result.subtotalBlok1).toBe(10000);
    expect(result.subtotalBlok2).toBe(0);
    expect(result.total).toBe(15000);
  });

  it("menghitung tagihan persis di batas blok (pemakaian = 10 m³)", () => {
    // 10 m³ × Rp2000 = Rp20.000 + abonemen Rp5.000 = Rp25.000
    const result = hitungTagihan(0, 10, settingsDefault);
    expect(result.pemakaian).toBe(10);
    expect(result.subtotalBlok1).toBe(20000);
    expect(result.subtotalBlok2).toBe(0);
    expect(result.total).toBe(25000);
  });

  it("menghitung tagihan lintas dua blok (pemakaian = 15 m³)", () => {
    // blok1: 10 m³ × Rp2000 = Rp20.000
    // blok2:  5 m³ × Rp3000 = Rp15.000
    // total: Rp20.000 + Rp15.000 + Rp5.000 (abonemen) = Rp40.000
    const result = hitungTagihan(0, 15, settingsDefault);
    expect(result.pemakaian).toBe(15);
    expect(result.subtotalBlok1).toBe(20000);
    expect(result.subtotalBlok2).toBe(15000);
    expect(result.total).toBe(40000);
  });

  it("menghitung tagihan pemakaian nol (tidak ada pemakaian)", () => {
    // Hanya abonemen
    const result = hitungTagihan(100, 100, settingsDefault);
    expect(result.pemakaian).toBe(0);
    expect(result.subtotalPemakaian).toBe(0);
    expect(result.total).toBe(5000);
  });

  it("tidak menghasilkan pemakaian negatif (meter akhir < meter awal)", () => {
    // Kasus error meter — pemakaian di-clamp ke 0
    const result = hitungTagihan(100, 90, settingsDefault);
    expect(result.pemakaian).toBe(0);
    expect(result.total).toBe(5000);
  });

  it("menggunakan legacy 2-blok fallback jika blokTarif tidak ada", () => {
    const settingsLegacy = {
      abonemen: 5000,
      hargaBlok1: 2000,
      batasBlok: 10,
      hargaBlok2: 3000,
      // blokTarif tidak ada → fallback legacy
    };
    const result = hitungTagihan(0, 15, settingsLegacy);
    expect(result.pemakaian).toBe(15);
    expect(result.total).toBe(40000);
  });

  it("blokDetail memiliki panjang yang benar", () => {
    const result = hitungTagihan(0, 15, settingsDefault);
    // settingsDefault punya 2 blok
    expect(result.blokDetail).toHaveLength(2);
  });
});

// ─── buildNomorTagihan ───────────────────────────────────────────────────────
describe("buildNomorTagihan", () => {
  it("menghasilkan format yang benar", () => {
    const result = buildNomorTagihan(2025, 1, 1, "Budi Santoso");
    expect(result).toBe("TAG-2025-01-001-BUDISANTOS");
  });

  it("memformat bulan dengan leading zero", () => {
    const result = buildNomorTagihan(2025, 9, 5, "Ana");
    expect(result).toBe("TAG-2025-09-005-ANA");
  });

  it("memotong nama lebih dari 10 karakter", () => {
    const result = buildNomorTagihan(2025, 12, 100, "Muhammad Rizal Fauzi");
    expect(result).toBe("TAG-2025-12-100-MUHAMMADRI");
  });

  it("menghapus spasi di nama", () => {
    const result = buildNomorTagihan(2025, 6, 1, "A B C");
    expect(result).toBe("TAG-2025-06-001-ABC");
  });
});

// ─── getBulanTahunAktif ──────────────────────────────────────────────────────
describe("getBulanTahunAktif", () => {
  it("mengembalikan bulan dan tahun saat ini", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2025-03-15"));
    const { bulan, tahun } = getBulanTahunAktif();
    expect(bulan).toBe(3);
    expect(tahun).toBe(2025);
    vi.useRealTimers();
  });
});

// ─── isMenunggak ─────────────────────────────────────────────────────────────
describe("isMenunggak", () => {
  it("bulan tagihan sebelum bulan aktif (tahun sama) selalu menunggak", () => {
    expect(isMenunggak(5, 2026, 7, 2026)).toBe(true);
  });

  it("tahun tagihan sebelum tahun aktif selalu menunggak", () => {
    expect(isMenunggak(12, 2025, 1, 2026)).toBe(true);
  });

  it("bulan tagihan setelah bulan aktif (tahun sama) tidak menunggak", () => {
    expect(isMenunggak(8, 2026, 7, 2026)).toBe(false);
  });

  // ── Batas menunggak (v1.4.1): (hari terakhir bulan − 1), bukan tanggal
  // tetap 25. Juli 2026 punya 31 hari → batas menunggak = tgl 30.
  it("bulan aktif (Juli, 31 hari), sebelum batas (tgl 29) → belum menunggak", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-29"));
    expect(isMenunggak(7, 2026, 7, 2026)).toBe(false);
    vi.useRealTimers();
  });

  it("bulan aktif (Juli, 31 hari), tepat batas (tgl 30) → sudah menunggak", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-30"));
    expect(isMenunggak(7, 2026, 7, 2026)).toBe(true);
    vi.useRealTimers();
  });

  it("bulan aktif (Juli, 31 hari), setelah batas (tgl 31) → menunggak", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-31"));
    expect(isMenunggak(7, 2026, 7, 2026)).toBe(true);
    vi.useRealTimers();
  });

  // ── Bulan 30 hari (Juni): batas menunggak = tgl 29.
  it("bulan aktif (Juni, 30 hari), sebelum batas (tgl 28) → belum menunggak", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-28"));
    expect(isMenunggak(6, 2026, 6, 2026)).toBe(false);
    vi.useRealTimers();
  });

  it("bulan aktif (Juni, 30 hari), tepat batas (tgl 29) → sudah menunggak", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-29"));
    expect(isMenunggak(6, 2026, 6, 2026)).toBe(true);
    vi.useRealTimers();
  });

  // ── Februari non-kabisat (2026, 28 hari): batas menunggak = tgl 27.
  it("bulan aktif (Februari 2026, non-kabisat, 28 hari), sebelum batas (tgl 26) → belum menunggak", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-02-26"));
    expect(isMenunggak(2, 2026, 2, 2026)).toBe(false);
    vi.useRealTimers();
  });

  it("bulan aktif (Februari 2026, non-kabisat, 28 hari), tepat batas (tgl 27) → sudah menunggak", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-02-27"));
    expect(isMenunggak(2, 2026, 2, 2026)).toBe(true);
    vi.useRealTimers();
  });

  // ── Februari kabisat (2024, 29 hari): batas menunggak = tgl 28.
  it("bulan aktif (Februari 2024, kabisat, 29 hari), sebelum batas (tgl 27) → belum menunggak", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2024-02-27"));
    expect(isMenunggak(2, 2024, 2, 2024)).toBe(false);
    vi.useRealTimers();
  });

  it("bulan aktif (Februari 2024, kabisat, 29 hari), tepat batas (tgl 28) → sudah menunggak", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2024-02-28"));
    expect(isMenunggak(2, 2024, 2, 2024)).toBe(true);
    vi.useRealTimers();
  });

  it("bulan aktif (Februari 2024, kabisat), tgl 29 (hari terakhir) → tetap menunggak", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2024-02-29"));
    expect(isMenunggak(2, 2024, 2, 2024)).toBe(true);
    vi.useRealTimers();
  });

  // ── REGRESI v1.4.2: parameter ketiga/keempat (bulanAktif/tahunAktif) HARUS
  // selalu bulan SEKARANG SUNGGUHAN (dari getBulanTahunAktif()), TIDAK BOLEH
  // bulan yang sedang ditampilkan/dipilih di layar (activeBulan). Bug yang
  // ditemukan di TagihanView/RekapView/TunggakanView v1.4.1: memanggil
  // isMenunggak(activeBulan, activeTahun, activeBulan, activeTahun) — bulan
  // dibandingkan terhadap DIRINYA SENDIRI. Jika activeBulan adalah bulan
  // LAMPAU (mis. melihat Juli sementara sekarang sudah Agustus), fungsi ini
  // salah jatuh ke cabang "bulan sama" (baris tagihanBulan === bulanAktif),
  // yang hanya membandingkan tanggal-hari-ini-sungguhan terhadap batas Juli
  // — dan karena tanggal hari ini di awal Agustus (mis. tgl 2) hampir pasti
  // BUKAN ≥ 30 (batas Juli), hasilnya SELALU false. Padahal Juli yang sudah
  // lama lewat semestinya SELALU dianggap menunggak (cabang tagihanBulan <
  // bulanAktif), terlepas dari tanggal berapa hari ini.
  it("REGRESI: bulan lampau (Juli) yang dilihat dari bulan sekarang jauh setelahnya (Agustus) tetap SELALU menunggak, bukan false karena kebetulan tanggal-hari-ini kecil", () => {
    vi.useFakeTimers();
    // Hari ini: 2 Agustus 2026. Tagihan Juli 2026 belum bayar.
    // Parameter ketiga/keempat WAJIB bulan sekarang (8, 2026) — BUKAN Juli
    // (7, 2026) meski itu bulan yang sedang "dilihat" di suatu UI.
    vi.setSystemTime(new Date("2026-08-02"));
    expect(isMenunggak(7, 2026, 8, 2026)).toBe(true);
    vi.useRealTimers();
  });

  it("REGRESI: pola SALAH (bulan dibandingkan terhadap dirinya sendiri) memang menghasilkan false — mendokumentasikan mengapa activeBulan tidak boleh dipakai sebagai bulanAktif", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-02"));
    // Ini BUKAN cara yang benar memanggil isMenunggak — sengaja didokumentasikan
    // sebagai bukti mengapa pola ini harus dihindari di semua pemanggil.
    expect(isMenunggak(7, 2026, 7, 2026)).toBe(false);
    vi.useRealTimers();
  });

  it("REGRESI: bulan lampau beberapa bulan sebelumnya (Juni, dilihat dari Agustus) tetap selalu menunggak", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-02"));
    expect(isMenunggak(6, 2026, 8, 2026)).toBe(true);
    vi.useRealTimers();
  });

  it("REGRESI: lintas tahun — Desember 2025 dilihat dari Februari 2026 tetap selalu menunggak", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-02-05"));
    expect(isMenunggak(12, 2025, 2, 2026)).toBe(true);
    vi.useRealTimers();
  });
});

// ─── getBatasMenunggakTanggal & getJumlahHariDalamBulan ──────────────────────
describe("getJumlahHariDalamBulan", () => {
  it("bulan 31 hari (Januari, Juli, Desember)", () => {
    expect(getJumlahHariDalamBulan(1, 2026)).toBe(31);
    expect(getJumlahHariDalamBulan(7, 2026)).toBe(31);
    expect(getJumlahHariDalamBulan(12, 2026)).toBe(31);
  });

  it("bulan 30 hari (April, Juni, September, November)", () => {
    expect(getJumlahHariDalamBulan(4, 2026)).toBe(30);
    expect(getJumlahHariDalamBulan(6, 2026)).toBe(30);
    expect(getJumlahHariDalamBulan(9, 2026)).toBe(30);
    expect(getJumlahHariDalamBulan(11, 2026)).toBe(30);
  });

  it("Februari non-kabisat → 28 hari", () => {
    expect(getJumlahHariDalamBulan(2, 2026)).toBe(28);
    expect(getJumlahHariDalamBulan(2, 2027)).toBe(28);
  });

  it("Februari kabisat → 29 hari", () => {
    expect(getJumlahHariDalamBulan(2, 2024)).toBe(29);
    expect(getJumlahHariDalamBulan(2, 2028)).toBe(29);
  });
});

describe("getBatasMenunggakTanggal", () => {
  it("bulan 31 hari (Juli) → batas tgl 30", () => {
    expect(getBatasMenunggakTanggal(7, 2026)).toBe(30);
  });

  it("bulan 30 hari (Juni) → batas tgl 29", () => {
    expect(getBatasMenunggakTanggal(6, 2026)).toBe(29);
  });

  it("bulan 30 hari (April) → batas tgl 29", () => {
    expect(getBatasMenunggakTanggal(4, 2026)).toBe(29);
  });

  it("Februari non-kabisat (2026, 2027) → batas tgl 27", () => {
    expect(getBatasMenunggakTanggal(2, 2026)).toBe(27);
    expect(getBatasMenunggakTanggal(2, 2027)).toBe(27);
  });

  it("Februari kabisat (2024, 2028) → batas tgl 28", () => {
    expect(getBatasMenunggakTanggal(2, 2024)).toBe(28);
    expect(getBatasMenunggakTanggal(2, 2028)).toBe(28);
  });
});

// ─── getMemberStartPeriode ───────────────────────────────────────────────────
describe("getMemberStartPeriode", () => {
  it("null jika createdAt tidak ada (undefined)", () => {
    expect(getMemberStartPeriode({ createdAt: undefined })).toBeNull();
  });

  it("null jika createdAt null", () => {
    expect(getMemberStartPeriode({ createdAt: null })).toBeNull();
  });

  it("membaca instance Timestamp Firestore dengan benar", () => {
    const date = new Date(2026, 2, 5); // 5 Maret 2026
    const ts = Timestamp.fromDate(date);
    const result = getMemberStartPeriode({ createdAt: ts });
    expect(result).toEqual({ bulan: 3, tahun: 2026 });
  });

  it("membaca object {seconds} (bentuk timestamp-like) dengan benar", () => {
    const date = new Date(2026, 6, 10); // 10 Juli 2026 (bulan 0-indexed di constructor Date)
    const result = getMemberStartPeriode({ createdAt: makeTimestampLike(date) });
    expect(result).toEqual({ bulan: 7, tahun: 2026 });
  });

  it("membaca instance Date langsung dengan benar", () => {
    const date = new Date(2026, 4, 15); // 15 Mei 2026
    const result = getMemberStartPeriode({ createdAt: date });
    expect(result).toEqual({ bulan: 5, tahun: 2026 });
  });

  it("menangani pergantian tahun dengan benar (Desember)", () => {
    const date = new Date(2025, 11, 31); // 31 Des 2025
    const result = getMemberStartPeriode({ createdAt: makeTimestampLike(date) });
    expect(result).toEqual({ bulan: 12, tahun: 2025 });
  });
});

// ─── isMemberTerdaftarSaatPeriode ────────────────────────────────────────────
describe("isMemberTerdaftarSaatPeriode", () => {
  // Kasus nyata yang dilaporkan: H.saini & Sandiono terdaftar Juli 2026, tapi
  // sempat tampil "Menunggak" di Tagihan/Rekap/Beranda bulan Mei 2026 —
  // ini kumpulan test yang memastikan skenario itu tidak terulang.
  const createdAtJuli2026 = makeTimestampLike(new Date(2026, 6, 10));

  it("bulan pendaftaran itu sendiri dianggap sudah terdaftar", () => {
    expect(isMemberTerdaftarSaatPeriode({ createdAt: createdAtJuli2026 }, 7, 2026)).toBe(true);
  });

  it("bulan sebelum pendaftaran (tahun sama) dianggap BELUM terdaftar", () => {
    expect(isMemberTerdaftarSaatPeriode({ createdAt: createdAtJuli2026 }, 6, 2026)).toBe(false);
  });

  it("bulan jauh sebelum pendaftaran (kasus nyata: Mei vs daftar Juli) dianggap BELUM terdaftar", () => {
    expect(isMemberTerdaftarSaatPeriode({ createdAt: createdAtJuli2026 }, 5, 2026)).toBe(false);
  });

  it("bulan setelah pendaftaran dianggap sudah terdaftar", () => {
    expect(isMemberTerdaftarSaatPeriode({ createdAt: createdAtJuli2026 }, 8, 2026)).toBe(true);
  });

  it("tahun sebelum tahun pendaftaran dianggap BELUM terdaftar", () => {
    expect(isMemberTerdaftarSaatPeriode({ createdAt: createdAtJuli2026 }, 12, 2025)).toBe(false);
  });

  it("tahun setelah tahun pendaftaran dianggap sudah terdaftar", () => {
    expect(isMemberTerdaftarSaatPeriode({ createdAt: createdAtJuli2026 }, 1, 2027)).toBe(true);
  });

  it("member tanpa createdAt (data lama) selalu dianggap sudah terdaftar", () => {
    expect(isMemberTerdaftarSaatPeriode({ createdAt: null }, 1, 2020)).toBe(true);
    expect(isMemberTerdaftarSaatPeriode({ createdAt: undefined }, 1, 2020)).toBe(true);
  });
});

// ─── getMemberStartPeriode — prioritas tanggalTerdaftar vs createdAt ─────────
describe("getMemberStartPeriode — prioritas field", () => {
  it("tanggalTerdaftar dipakai jika ada, mengabaikan createdAt", () => {
    const tanggalTerdaftar = makeTimestampLike(new Date(2026, 6, 1)); // Juli 2026 (koreksi manual)
    const createdAt = makeTimestampLike(new Date(2026, 2, 1)); // Maret 2026 (waktu submit form asli)
    const result = getMemberStartPeriode({ tanggalTerdaftar, createdAt });
    expect(result).toEqual({ bulan: 7, tahun: 2026 });
  });

  it("fallback ke createdAt jika tanggalTerdaftar kosong (data lama sebelum fitur ini ada)", () => {
    const createdAt = makeTimestampLike(new Date(2026, 2, 1)); // Maret 2026
    const result = getMemberStartPeriode({ tanggalTerdaftar: undefined, createdAt });
    expect(result).toEqual({ bulan: 3, tahun: 2026 });
  });

  it("null jika keduanya kosong", () => {
    expect(getMemberStartPeriode({ tanggalTerdaftar: null, createdAt: null })).toBeNull();
  });
});

// ─── getMemberEndPeriode ──────────────────────────────────────────────────────
describe("getMemberEndPeriode", () => {
  it("null jika tanggalNonaktif tidak ada (member masih aktif)", () => {
    expect(getMemberEndPeriode({ tanggalNonaktif: undefined })).toBeNull();
    expect(getMemberEndPeriode({ tanggalNonaktif: null })).toBeNull();
  });

  it("membaca tanggalNonaktif dengan benar jika ada", () => {
    const tanggalNonaktif = makeTimestampLike(new Date(2026, 5, 20)); // 20 Juni 2026
    expect(getMemberEndPeriode({ tanggalNonaktif })).toEqual({ bulan: 6, tahun: 2026 });
  });
});

// ─── isMemberTerdaftarSaatPeriode — batas atas (tanggalNonaktif) + reaktivasi ─
describe("isMemberTerdaftarSaatPeriode — batas atas dan reaktivasi", () => {
  // Skenario nyata yang didiskusikan: daftar Januari, berhenti Juni, aktif
  // lagi Agustus (tanggalTerdaftar diperbarui ke Agustus saat reaktivasi).
  const tanggalPendaftaranPertama = makeTimestampLike(new Date(2026, 0, 10)); // Jan 2026

  it("bulan setelah tanggalNonaktif dianggap TIDAK terdaftar (berhenti, belum reaktivasi)", () => {
    const member = {
      tanggalTerdaftar: tanggalPendaftaranPertama,
      tanggalNonaktif: makeTimestampLike(new Date(2026, 5, 15)), // berhenti Juni 2026
    };
    expect(isMemberTerdaftarSaatPeriode(member, 7, 2026)).toBe(false); // Juli setelah berhenti
    expect(isMemberTerdaftarSaatPeriode(member, 12, 2026)).toBe(false); // Desember setelah berhenti
  });

  it("bulan pada/sebelum tanggalNonaktif tetap dianggap terdaftar", () => {
    const member = {
      tanggalTerdaftar: tanggalPendaftaranPertama,
      tanggalNonaktif: makeTimestampLike(new Date(2026, 5, 15)), // berhenti Juni 2026
    };
    expect(isMemberTerdaftarSaatPeriode(member, 6, 2026)).toBe(true); // bulan berhenti itu sendiri
    expect(isMemberTerdaftarSaatPeriode(member, 3, 2026)).toBe(true); // jauh sebelum berhenti
  });

  it("setelah reaktivasi (tanggalTerdaftar diperbarui ke Agustus, tanggalNonaktif direset null), Juni-Juli tidak dihitung tunggakan tapi Agustus dst terdaftar", () => {
    const memberSetelahReaktivasi = {
      tanggalTerdaftar: makeTimestampLike(new Date(2026, 7, 1)), // reaktivasi Agustus 2026
      tanggalNonaktif: null, // direset saat reaktivasi
    };
    // Juni & Juli (periode nonaktif) tidak dianggap terdaftar — tidak ditagih
    expect(isMemberTerdaftarSaatPeriode(memberSetelahReaktivasi, 6, 2026)).toBe(false);
    expect(isMemberTerdaftarSaatPeriode(memberSetelahReaktivasi, 7, 2026)).toBe(false);
    // Agustus dst dianggap terdaftar kembali
    expect(isMemberTerdaftarSaatPeriode(memberSetelahReaktivasi, 8, 2026)).toBe(true);
    expect(isMemberTerdaftarSaatPeriode(memberSetelahReaktivasi, 9, 2026)).toBe(true);
  });

  it("member aktif tanpa tanggalNonaktif tidak punya batas atas", () => {
    const member = { tanggalTerdaftar: tanggalPendaftaranPertama, tanggalNonaktif: null };
    expect(isMemberTerdaftarSaatPeriode(member, 12, 2030)).toBe(true); // jauh di masa depan tetap true
  });
});

// ─── toDateInputValue ─────────────────────────────────────────────────────────
describe("toDateInputValue", () => {
  it("string kosong jika value null/undefined", () => {
    expect(toDateInputValue(null)).toBe("");
    expect(toDateInputValue(undefined)).toBe("");
  });

  it("format YYYY-MM-DD dengan benar dari Timestamp", () => {
    const ts = Timestamp.fromDate(new Date(2026, 6, 5)); // 5 Juli 2026
    expect(toDateInputValue(ts)).toBe("2026-07-05");
  });

  it("padding angka satu digit dengan benar (bulan dan tanggal < 10)", () => {
    const ts = makeTimestampLike(new Date(2026, 0, 3)); // 3 Januari 2026
    expect(toDateInputValue(ts)).toBe("2026-01-03");
  });

  it("format benar dari instance Date langsung", () => {
    expect(toDateInputValue(new Date(2026, 11, 25))).toBe("2026-12-25"); // 25 Des 2026
  });
});

// ─── buildRekapRows ───────────────────────────────────────────────────────────
describe("buildRekapRows", () => {
  const baseMember = (overrides: Partial<Member>): Member => ({
    id: "m1",
    nama: "Test",
    nomorSambungan: "001",
    alamat: "",
    rt: "",
    dusun: "",
    status: "aktif",
    ...overrides,
  } as Member);

  const baseTagihan = (overrides: Partial<Tagihan>): Tagihan => ({
    id: "t1",
    nomorTagihan: "TAG-1",
    memberId: "m1",
    memberNama: "Test",
    memberNomorSambungan: "001",
    memberDusun: "Dusun A",
    memberRT: "001",
    bulan: 7,
    tahun: 2026,
    meterAwal: 0,
    meterAkhir: 0,
    pemakaian: 0,
    hargaHistoryId: "",
    abonemenSnapshot: 0,
    hargaBlok1Snapshot: 0,
    batasBlokSnapshot: 0,
    hargaBlok2Snapshot: 0,
    subtotalBlok1: 0,
    subtotalBlok2: 0,
    subtotalPemakaian: 0,
    total: 0,
    status: "belum",
    tanggalBayar: null,
    tanggalEntry: null,
    entryOleh: "",
    catatan: "",
    ...overrides,
  } as Tagihan);

  it("member dengan tagihan lunas → status lunas, menunggak selalu false", () => {
    const members = [baseMember({ id: "m1", status: "aktif" })];
    const tagihan = [baseTagihan({ memberId: "m1", status: "lunas", total: 25000 })];
    const rows = buildRekapRows(tagihan, members, 7, 2026, 8, 2026);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("lunas");
    expect(rows[0].menunggak).toBe(false);
    expect(rows[0].total).toBe(25000);
  });

  it("member dengan tagihan belum-bayar yang sudah di-entry, dilihat dari bulan lampau → menunggak true", () => {
    const members = [baseMember({ id: "m1", status: "aktif" })];
    // Tagihan Juni, belum bayar, dilihat dari sudut pandang Agustus (bulan lampau)
    const tagihan = [baseTagihan({ memberId: "m1", bulan: 6, tahun: 2026, status: "belum" })];
    const rows = buildRekapRows(tagihan, members, 6, 2026, 8, 2026);
    expect(rows[0].status).toBe("belum");
    expect(rows[0].menunggak).toBe(true);
  });

  it("member yang belum pernah di-entry sama sekali (virtual) tetap muncul sebagai belum-bayar", () => {
    const members = [baseMember({ id: "m1", status: "aktif" })];
    const rows = buildRekapRows([], members, 6, 2026, 8, 2026);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("belum");
    expect(rows[0].total).toBe(0);
    expect(rows[0].menunggak).toBe(true); // Juni dilihat dari Agustus = bulan lampau = menunggak
  });

  it("member yang belum terdaftar pada periode ini DAN belum punya tagihan → dikecualikan", () => {
    const createdAtAgustus = makeTimestampLike(new Date(2026, 7, 1)); // daftar Agustus 2026
    const members = [baseMember({ id: "m1", status: "aktif", createdAt: createdAtAgustus })];
    // Rekap untuk bulan Juni (sebelum member ini terdaftar), tidak ada tagihan tercatat
    const rows = buildRekapRows([], members, 6, 2026, 8, 2026);
    expect(rows).toHaveLength(0);
  });

  it("member yang belum terdaftar pada periode TAPI sudah punya tagihan tercatat → tetap ditampilkan (transaksi nyata)", () => {
    const createdAtAgustus = makeTimestampLike(new Date(2026, 7, 1));
    const members = [baseMember({ id: "m1", status: "aktif", createdAt: createdAtAgustus })];
    const tagihan = [baseTagihan({ memberId: "m1", bulan: 6, tahun: 2026, status: "lunas" })];
    const rows = buildRekapRows(tagihan, members, 6, 2026, 8, 2026);
    expect(rows).toHaveLength(1);
  });

  it("member non-aktif tidak ikut muncul di rekap", () => {
    const members = [baseMember({ id: "m1", status: "nonaktif" })];
    const rows = buildRekapRows([], members, 6, 2026, 8, 2026);
    expect(rows).toHaveLength(0);
  });
});

// ─── Periode Tagihan v1.8.0 (SPEC §4, uji T1–T3) ─────────────────────────────

// T1 — getFasePeriodeTagihan: tabel kasus. Batas Menunggak dinamis (hari terakhir bulan − 1):
// Sep (30 hari) → periode 20–28, menunggak 29 · Okt (31 hari) → 20–29, menunggak 30 ·
// Feb 2027 (28 hari) → 20–26, menunggak 27 · Feb 2028 (29 hari) → 20–27, menunggak 28.
describe("getFasePeriodeTagihan (T1)", () => {
  it("konstanta mulai periode tagihan = 20", () => {
    expect(TANGGAL_MULAI_PERIODE_TAGIHAN).toBe(20);
  });

  // [deskripsi, bulan, tahun, hariIni, fase yang diharapkan] — bulan tagihan = bulan hari ini
  const bulanSama: Array<[string, number, number, number, FasePeriode]> = [
    ["Sep 2026 tgl 1", 9, 2026, 1, "belum-periode"],
    ["Sep 2026 tgl 19", 9, 2026, 19, "belum-periode"],
    ["Sep 2026 tgl 20", 9, 2026, 20, "periode"],
    ["Sep 2026 tgl 28", 9, 2026, 28, "periode"],
    ["Sep 2026 tgl 29", 9, 2026, 29, "lewat-batas"],
    ["Sep 2026 tgl 30", 9, 2026, 30, "lewat-batas"],
    ["Okt 2026 tgl 19", 10, 2026, 19, "belum-periode"],
    ["Okt 2026 tgl 20", 10, 2026, 20, "periode"],
    ["Okt 2026 tgl 29", 10, 2026, 29, "periode"],
    ["Okt 2026 tgl 30", 10, 2026, 30, "lewat-batas"],
    ["Okt 2026 tgl 31", 10, 2026, 31, "lewat-batas"],
    ["Feb 2027 tgl 19", 2, 2027, 19, "belum-periode"],
    ["Feb 2027 tgl 20", 2, 2027, 20, "periode"],
    ["Feb 2027 tgl 26", 2, 2027, 26, "periode"],
    ["Feb 2027 tgl 27", 2, 2027, 27, "lewat-batas"],
    ["Feb 2027 tgl 28", 2, 2027, 28, "lewat-batas"],
    ["Feb 2028 (kabisat) tgl 19", 2, 2028, 19, "belum-periode"],
    ["Feb 2028 (kabisat) tgl 20", 2, 2028, 20, "periode"],
    ["Feb 2028 (kabisat) tgl 27", 2, 2028, 27, "periode"],
    ["Feb 2028 (kabisat) tgl 28", 2, 2028, 28, "lewat-batas"],
    ["Feb 2028 (kabisat) tgl 29", 2, 2028, 29, "lewat-batas"],
  ];
  it.each(bulanSama)("bulan yang sama — %s → %s", (_d, bulan, tahun, hari, harapan) => {
    expect(getFasePeriodeTagihan(bulan, tahun, bulan, tahun, hari)).toBe(harapan);
  });

  // [deskripsi, bulan tagihan, tahun tagihan, bulan hari ini, tahun hari ini, hariIni, fase]
  const lintasBulan: Array<[string, number, number, number, number, number, FasePeriode]> = [
    ["bulan lampau (Agu 2026, hari ini Sep tgl 1)", 8, 2026, 9, 2026, 1, "lewat-batas"],
    ["bulan lampau (Jun 2026, hari ini Sep tgl 15)", 6, 2026, 9, 2026, 15, "lewat-batas"],
    ["bulan depan (Okt 2026, hari ini Sep tgl 30)", 10, 2026, 9, 2026, 30, "belum-periode"],
    ["bulan depan (Okt 2026, hari ini Sep tgl 1)", 10, 2026, 9, 2026, 1, "belum-periode"],
    ["lintas tahun lampau (Des 2025, hari ini Jan 2026 tgl 5)", 12, 2025, 1, 2026, 5, "lewat-batas"],
    ["lintas tahun lampau (Des 2026, hari ini Jan 2027 tgl 25)", 12, 2026, 1, 2027, 25, "lewat-batas"],
    ["lintas tahun depan (Jan 2027, hari ini Des 2026 tgl 31)", 1, 2027, 12, 2026, 31, "belum-periode"],
    ["tahun depan, bulan lebih awal (Mar 2027, hari ini Sep 2026 tgl 28)", 3, 2027, 9, 2026, 28, "belum-periode"],
    ["tahun lampau, bulan lebih akhir (Nov 2025, hari ini Mar 2026 tgl 1)", 11, 2025, 3, 2026, 1, "lewat-batas"],
  ];
  it.each(lintasBulan)("%s → %s", (_d, bulan, tahun, bulanAktif, tahunAktif, hari, harapan) => {
    expect(getFasePeriodeTagihan(bulan, tahun, bulanAktif, tahunAktif, hari)).toBe(harapan);
  });

  describe("tanpa argumen hariIni → memakai tanggal sistem", () => {
    afterEach(() => { vi.useRealTimers(); });
    it("tgl 19 → belum-periode, tgl 20 → periode, tgl 29 → lewat-batas (Sep 2026)", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 8, 19, 12, 0, 0));
      expect(getFasePeriodeTagihan(9, 2026, 9, 2026)).toBe("belum-periode");
      vi.setSystemTime(new Date(2026, 8, 20, 12, 0, 0));
      expect(getFasePeriodeTagihan(9, 2026, 9, 2026)).toBe("periode");
      vi.setSystemTime(new Date(2026, 8, 29, 12, 0, 0));
      expect(getFasePeriodeTagihan(9, 2026, 9, 2026)).toBe("lewat-batas");
    });
  });

  it("untuk setiap bulan 2026–2028 urutan fase naik: 19 hari belum-periode, lalu periode, lalu lewat-batas", () => {
    for (let tahun = 2026; tahun <= 2028; tahun++) {
      for (let bulan = 1; bulan <= 12; bulan++) {
        const jumlahHari = getJumlahHariDalamBulan(bulan, tahun);
        const batas = getBatasMenunggakTanggal(bulan, tahun);
        const hitung: Record<FasePeriode, number> = { "belum-periode": 0, periode: 0, "lewat-batas": 0 };
        let urutanSebelumnya = 0;
        const urutan: Record<FasePeriode, number> = { "belum-periode": 0, periode: 1, "lewat-batas": 2 };
        for (let hari = 1; hari <= jumlahHari; hari++) {
          const fase = getFasePeriodeTagihan(bulan, tahun, bulan, tahun, hari);
          hitung[fase]++;
          expect(urutan[fase]).toBeGreaterThanOrEqual(urutanSebelumnya); // tidak pernah mundur
          urutanSebelumnya = urutan[fase];
        }
        expect(hitung["belum-periode"]).toBe(TANGGAL_MULAI_PERIODE_TAGIHAN - 1);
        expect(hitung.periode).toBe(batas - TANGGAL_MULAI_PERIODE_TAGIHAN);
        expect(hitung["lewat-batas"]).toBe(jumlahHari - batas + 1);
        expect(hitung.periode).toBeGreaterThan(0); // jendela periode tidak pernah kosong (Feb terpendek: 20–26)
      }
    }
  });
});

// T2 — invarian: fase === 'lewat-batas' ⇔ isMenunggak(...) untuk SEMUA hari pada semua bulan 2026–2028
// (termasuk Feb 2028 kabisat). "Hari ini" digeser dengan fake timers; bulan tagihan dicoba untuk
// seluruh 36 bulan 2026–2028 (lampau, sama, depan, lintas tahun). Argumen hariIni eksplisit harus
// memberi hasil sama dengan bawaan.
describe("invarian fase periode ⇔ isMenunggak (T2)", () => {
  afterEach(() => { vi.useRealTimers(); });

  it("fase 'lewat-batas' ⇔ isMenunggak untuk setiap hari 2026–2028 × setiap bulan tagihan 2026–2028", () => {
    vi.useFakeTimers();
    const selisih: string[] = [];
    let dibandingkan = 0;
    let hariDiuji = 0;
    for (let tahunH = 2026; tahunH <= 2028; tahunH++) {
      for (let bulanH = 1; bulanH <= 12; bulanH++) {
        const jumlahHari = getJumlahHariDalamBulan(bulanH, tahunH);
        for (let hari = 1; hari <= jumlahHari; hari++) {
          vi.setSystemTime(new Date(tahunH, bulanH - 1, hari, 12, 0, 0));
          hariDiuji++;
          for (let tahunT = 2026; tahunT <= 2028; tahunT++) {
            for (let bulanT = 1; bulanT <= 12; bulanT++) {
              const fase = getFasePeriodeTagihan(bulanT, tahunT, bulanH, tahunH);
              const faseEksplisit = getFasePeriodeTagihan(bulanT, tahunT, bulanH, tahunH, hari);
              const menunggak = isMenunggak(bulanT, tahunT, bulanH, tahunH);
              dibandingkan++;
              if ((fase === "lewat-batas") !== menunggak || fase !== faseEksplisit) {
                selisih.push(`hari ini ${tahunH}-${bulanH}-${hari}, tagihan ${tahunT}-${bulanT}: fase=${fase}, isMenunggak=${menunggak}`);
              }
            }
          }
        }
      }
    }
    expect(hariDiuji).toBe(365 + 365 + 366); // 2026, 2027, 2028 (kabisat)
    expect(dibandingkan).toBe(1096 * 36);
    expect(selisih).toEqual([]);
  });
});

// T3 — getStatusTampil: seluruh 6 baris matriks SPEC §4.3 (+ penjaga tambahan)
describe("getStatusTampil (T3)", () => {
  it("baris 1 — dokumen ada & lunas → Lunas di fase apa pun (juga sebelum periode)", () => {
    for (const fase of ["belum-periode", "periode", "lewat-batas"] as FasePeriode[]) {
      expect(getStatusTampil("lunas", true, fase)).toStrictEqual({ tier: "lunas", label: "Lunas" });
    }
  });

  it("baris 2 — dokumen ada, belum bayar, belum-periode / periode → Ditagih", () => {
    expect(getStatusTampil("belum", true, "belum-periode")).toStrictEqual({ tier: "ditagih", label: "Ditagih" });
    expect(getStatusTampil("belum", true, "periode")).toStrictEqual({ tier: "ditagih", label: "Ditagih" });
  });

  it("baris 3 — dokumen ada, belum bayar, lewat-batas → Menunggak (nominal nyata, tanpa penanda)", () => {
    expect(getStatusTampil("belum", true, "lewat-batas")).toStrictEqual({ tier: "menunggak", label: "Menunggak" });
  });

  it("baris 4 — tanpa dokumen, belum-periode → netral 'Belum Periode'", () => {
    expect(getStatusTampil("belum", false, "belum-periode")).toStrictEqual({ tier: "netral", label: "Belum Periode" });
  });

  it("baris 5 — tanpa dokumen, periode → gaya ditagih (amber) berlabel 'Perlu Dientry'", () => {
    expect(getStatusTampil("belum", false, "periode")).toStrictEqual({ tier: "ditagih", label: "Perlu Dientry" });
  });

  it("baris 6 — tanpa dokumen, lewat-batas → Menunggak + penanda 'Perlu Dientry'", () => {
    expect(getStatusTampil("belum", false, "lewat-batas")).toStrictEqual({
      tier: "menunggak", label: "Menunggak", penanda: "Perlu Dientry",
    });
  });

  it("penanda hanya muncul pada Menunggak tanpa dokumen", () => {
    for (const status of ["lunas", "belum"] as const) {
      for (const ada of [true, false]) {
        for (const fase of ["belum-periode", "periode", "lewat-batas"] as FasePeriode[]) {
          const hasil = getStatusTampil(status, ada, fase);
          const harusAda = status === "belum" && !ada && fase === "lewat-batas";
          expect(hasil.penanda !== undefined).toBe(harusAda);
        }
      }
    }
  });

  it("tier 'menunggak' ⇔ fase 'lewat-batas' untuk semua pelanggan yang belum lunas", () => {
    for (const ada of [true, false]) {
      for (const fase of ["belum-periode", "periode", "lewat-batas"] as FasePeriode[]) {
        expect(getStatusTampil("belum", ada, fase).tier === "menunggak").toBe(fase === "lewat-batas");
      }
    }
  });
});

// ─── T6 susunRiwayatBulan (v1.8.0 Tahap 2) ───────────────────────────────────
describe("susunRiwayatBulan (T6)", () => {
  // Pelanggan AKTIF yang terdaftar 10 Juni 2026.
  const memberJuni = {
    status: "aktif" as const,
    tanggalTerdaftar: makeTimestampLike(new Date(2026, 5, 10)),
    createdAt: undefined,
    tanggalNonaktif: undefined,
  };

  const dok = (bulan: number, tahun: number, extra: Partial<Tagihan> = {}): Tagihan =>
    ({
      id: `t-${tahun}-${bulan}`,
      nomorTagihan: `TAG-${tahun}${bulan}`,
      memberId: "m1",
      memberNama: "Budi",
      bulan,
      tahun,
      meterAwal: 10,
      meterAkhir: 25,
      pemakaian: 15,
      total: 45000,
      status: "lunas",
      ...extra,
    }) as Tagihan;

  const ringkas = (rows: ReturnType<typeof susunRiwayatBulan>) =>
    rows.map((r) => `${r.tahun}-${r.bulan}|${r.adaDokumen ? "dok" : "virtual"}|${r.status.label}${r.status.penanda ? "+" + r.status.penanda : ""}`);

  it("terdaftar Juni, dokumen hanya Juni, hari ini 10 Sep → Sep 'Belum Periode', Agu/Jul 'Menunggak+Perlu Dientry', Jun = dokumen", () => {
    const rows = susunRiwayatBulan(memberJuni, [dok(6, 2026)], 9, 2026, 10);
    expect(ringkas(rows)).toEqual([
      "2026-9|virtual|Belum Periode",
      "2026-8|virtual|Menunggak+Perlu Dientry",
      "2026-7|virtual|Menunggak+Perlu Dientry",
      "2026-6|dok|Lunas",
    ]);
  });

  it("hari ini 25 Sep → Sep 'Perlu Dientry' (tanpa penanda, gaya ditagih)", () => {
    const rows = susunRiwayatBulan(memberJuni, [dok(6, 2026)], 9, 2026, 25);
    expect(rows[0].status).toStrictEqual({ tier: "ditagih", label: "Perlu Dientry" });
    expect(rows[0].fase).toBe("periode");
    expect(rows[1].status.label).toBe("Menunggak");
  });

  it("hari ini 29 Sep → Sep ikut Menunggak + penanda 'Perlu Dientry'", () => {
    const rows = susunRiwayatBulan(memberJuni, [dok(6, 2026)], 9, 2026, 29);
    expect(rows[0].status).toStrictEqual({ tier: "menunggak", label: "Menunggak", penanda: "Perlu Dientry" });
  });

  it("baris tanpa dokumen: Rp 0, tanpa pemakaian, bukan iuran rata", () => {
    const [sep] = susunRiwayatBulan(memberJuni, [dok(6, 2026)], 9, 2026, 10);
    expect(sep).toMatchObject({ adaDokumen: false, total: 0, pemakaian: 0, iuranRata: false, fase: "belum-periode" });
    expect(sep.kunci).toBe("virtual-2026-9");
  });

  it("dokumen: nominal & pemakaian nyata; status mengikuti matriks (belum bayar lewat-batas → Menunggak tanpa penanda)", () => {
    const rows = susunRiwayatBulan(memberJuni, [dok(6, 2026, { status: "belum" })], 9, 2026, 10);
    const jun = rows.find((r) => r.bulan === 6)!;
    expect(jun).toMatchObject({ adaDokumen: true, total: 45000, pemakaian: 15, kunci: "t-2026-6", iuranRata: false });
    expect(jun.status).toStrictEqual({ tier: "menunggak", label: "Menunggak" });
  });

  it("dokumen belum bayar pada bulan berjalan fase periode → 'Ditagih' (bukan 'Belum')", () => {
    const rows = susunRiwayatBulan(memberJuni, [dok(9, 2026, { status: "belum" })], 9, 2026, 25);
    expect(rows[0].status).toStrictEqual({ tier: "ditagih", label: "Ditagih" });
  });

  it("meter 0 → 0 ditandai iuranRata; meter berselisih tidak", () => {
    const rows = susunRiwayatBulan(
      memberJuni,
      [dok(6, 2026, { meterAwal: 0, meterAkhir: 0, pemakaian: 0, total: 20000 }), dok(7, 2026)],
      9, 2026, 10
    );
    expect(rows.find((r) => r.bulan === 6)!.iuranRata).toBe(true);
    expect(rows.find((r) => r.bulan === 7)!.iuranRata).toBe(false);
  });

  it("dokumen bulan depan (entry lebih awal) dan sebelum tanggal terdaftar TIDAK disembunyikan", () => {
    const rows = susunRiwayatBulan(memberJuni, [dok(5, 2026), dok(10, 2026, { status: "belum" })], 9, 2026, 10);
    expect(rows.map((r) => `${r.tahun}-${r.bulan}`)).toEqual(["2026-10", "2026-9", "2026-8", "2026-7", "2026-6", "2026-5"]);
    expect(rows[0]).toMatchObject({ adaDokumen: true, fase: "belum-periode" });
    expect(rows[0].status.label).toBe("Ditagih");
  });

  it("urutan terbaru di atas lintas tahun: daftar Nov 2025, hari ini 5 Feb 2026", () => {
    const member = { ...memberJuni, tanggalTerdaftar: makeTimestampLike(new Date(2025, 10, 5)) };
    const rows = susunRiwayatBulan(member, [], 2, 2026, 5);
    expect(rows.map((r) => `${r.tahun}-${r.bulan}`)).toEqual(["2026-2", "2026-1", "2025-12", "2025-11"]);
    expect(rows.every((r) => !r.adaDokumen)).toBe(true);
  });

  it("pelanggan baru bulan ini → hanya satu baris (bulan berjalan)", () => {
    const member = { ...memberJuni, tanggalTerdaftar: makeTimestampLike(new Date(2026, 8, 3)) };
    expect(ringkas(susunRiwayatBulan(member, [], 9, 2026, 10))).toEqual(["2026-9|virtual|Belum Periode"]);
  });

  it("terdaftar di bulan depan → tidak ada baris turunan", () => {
    const member = { ...memberJuni, tanggalTerdaftar: makeTimestampLike(new Date(2026, 9, 3)) };
    expect(susunRiwayatBulan(member, [], 9, 2026, 10)).toEqual([]);
  });

  it("tanpa tanggalTerdaftar & createdAt → hanya bulan berjalan (sama seperti TunggakanView)", () => {
    const member = { status: "aktif" as const, tanggalTerdaftar: undefined, createdAt: undefined, tanggalNonaktif: undefined };
    expect(ringkas(susunRiwayatBulan(member, [], 9, 2026, 25))).toEqual(["2026-9|virtual|Perlu Dientry"]);
  });

  it("batas atas: aktif tetapi bertanggalNonaktif Agustus → tidak ada baris turunan setelah Agustus", () => {
    const member = { ...memberJuni, tanggalNonaktif: makeTimestampLike(new Date(2026, 7, 15)) };
    const rows = susunRiwayatBulan(member, [], 9, 2026, 10);
    expect(rows.map((r) => `${r.tahun}-${r.bulan}`)).toEqual(["2026-8", "2026-7", "2026-6"]);
  });

  it("pelanggan non-aktif / pindah → hanya dokumen nyata, tanpa baris turunan", () => {
    for (const status of ["nonaktif", "pindah"] as const) {
      const member = { ...memberJuni, status, tanggalNonaktif: makeTimestampLike(new Date(2026, 7, 15)) };
      expect(susunRiwayatBulan(member, [], 9, 2026, 10)).toEqual([]);
      const rows = susunRiwayatBulan(member, [dok(6, 2026), dok(7, 2026)], 9, 2026, 10);
      expect(rows.map((r) => `${r.bulan}|${r.adaDokumen}`)).toEqual(["7|true", "6|true"]);
    }
  });

  it("kunci unik; dua dokumen pada bulan yang sama sama-sama tampil (tidak ada data hilang)", () => {
    const rows = susunRiwayatBulan(memberJuni, [dok(6, 2026, { id: "a" }), dok(6, 2026, { id: "b" })], 9, 2026, 10);
    expect(rows.filter((r) => r.bulan === 6).map((r) => r.kunci).sort()).toEqual(["a", "b"]);
    expect(new Set(rows.map((r) => r.kunci)).size).toBe(rows.length);
  });

  it("tidak mengubah masukan", () => {
    const masukan = [dok(7, 2026), dok(6, 2026)];
    const salinan = [...masukan];
    susunRiwayatBulan(memberJuni, masukan, 9, 2026, 10);
    expect(masukan).toEqual(salinan);
  });

  it("pelanggan AKTIF KEMBALI (reaktivasi): baris turunan dihitung dari tanggal terdaftar SAAT INI; dokumen lama tetap tampil", () => {
    // Aktif Mar–Apr (ada dokumen), nonaktif Mei–Jul, aktif kembali 12 Agu (tanggalTerdaftar diperbarui ke Agu).
    const member = { ...memberJuni, tanggalTerdaftar: makeTimestampLike(new Date(2026, 7, 12)) };
    const rows = susunRiwayatBulan(member, [dok(3, 2026), dok(4, 2026)], 9, 2026, 29);
    expect(ringkas(rows)).toEqual([
      "2026-9|virtual|Menunggak+Perlu Dientry",
      "2026-8|virtual|Menunggak+Perlu Dientry",
      "2026-4|dok|Lunas",
      "2026-3|dok|Lunas",
    ]); // tidak ada baris turunan untuk Mei–Jul (masa nonaktif)
  });

  it("konsisten dengan getStatusTampil + getFasePeriodeTagihan untuk setiap baris (satu sumber label)", () => {
    for (const hari of [1, 19, 20, 28, 29, 30]) {
      const rows = susunRiwayatBulan(memberJuni, [dok(6, 2026, { status: "belum" })], 9, 2026, hari);
      for (const r of rows) {
        const fase = getFasePeriodeTagihan(r.bulan, r.tahun, 9, 2026, hari);
        expect(r.fase).toBe(fase);
        expect(r.status).toStrictEqual(getStatusTampil("belum", r.adaDokumen, fase));
      }
    }
  });
});
