// Aturan murni tagihan: ID tunggal per pelanggan+bulan, penolakan angka negatif, meter terakhir, rincian struk.
import { describe, it, expect } from "vitest";
import { buatIdTagihan, periksaTagihan, cariMeterTerakhir, nomorUrutBerikutnya, rincianTagihan, adalahIuranRata } from "../tagihan";
import { isMemberTerdaftarSaatPeriode, buildRekapRows, hariIniLokal } from "../helpers";
import { periksaPeriode } from "@/components/features/members/periodeNonaktif";
import type { Member, Tagihan } from "@/types";

const ts = (iso: string) => new Date(iso);
const dok = (bulan: number, meterAwal: number, meterAkhir: number, lain: Partial<Tagihan> = {}) =>
  ({ bulan, tahun: 2026, meterAwal, meterAkhir, ...lain }) as Tagihan;

describe("ID dan angka tagihan", () => {
  it("satu ID untuk satu pelanggan per bulan", () => {
    expect(buatIdTagihan("m1", 2026, 9)).toBe("m1_2026_9");
  });
  it("angka negatif atau meter mundur ditolak", () => {
    const sah = { total: 10, meterAwal: 1, meterAkhir: 2, pemakaian: 1, subtotalPemakaian: 5 };
    expect(periksaTagihan(sah as never)).toBeNull();
    expect(periksaTagihan({ ...sah, total: -1 } as never)).not.toBeNull();
    expect(periksaTagihan({ ...sah, meterAwal: -1 } as never)).not.toBeNull();
    expect(periksaTagihan({ ...sah, meterAkhir: 0 } as never)).not.toBeNull();
    expect(periksaTagihan({ ...sah, total: NaN } as never)).not.toBeNull();
  });
  it("nomor urut tidak diulang setelah ada tagihan dihapus", () => {
    expect(nomorUrutBerikutnya(["TAG-2026-09-001-A", "TAG-2026-09-003-C"])).toBe(4);
    expect(nomorUrutBerikutnya([])).toBe(1);
  });
});

describe("meter awal mengikuti pencatatan terakhir", () => {
  it("melewati bulan yang belum dientry", () => {
    expect(cariMeterTerakhir([dok(6, 0, 40)], 9, 2026)).toMatchObject({ meter: 40, bulan: 6, bulanKosong: 2, bulanIuranRata: 0 });
  });
  it("iuran rata (meter 0) tidak dianggap angka meter", () => {
    const info = cariMeterTerakhir([dok(6, 0, 40), dok(7, 0, 0, { jenisEntry: "rata" })], 8, 2026);
    expect(info).toMatchObject({ meter: 40, bulanIuranRata: 1 });
  });
  it("hanya iuran rata → meter null; tanpa riwayat → null", () => {
    expect(cariMeterTerakhir([dok(7, 0, 0)], 8, 2026)).toMatchObject({ meter: null, bulanIuranRata: 1 });
    expect(cariMeterTerakhir([], 8, 2026)).toBeNull();
  });
  it("bacaan meter 0 yang sah (jenisEntry meter) tetap dipakai", () => {
    expect(adalahIuranRata(dok(7, 0, 0, { jenisEntry: "meter" }))).toBe(false);
  });
});

describe("rincian struk menjumlah tepat sama dengan total", () => {
  const jumlah = (t: Tagihan) => rincianTagihan(t).reduce((s, b) => s + b.nominal, 0);
  it("tiga blok", () => {
    const t = dok(9, 0, 30, {
      pemakaian: 30,
      abonemenSnapshot: 5000, total: 105000, subtotalPemakaian: 100000, subtotalBlok1: 20000, subtotalBlok2: 30000,
      blokSnapshotList: [
        { batasAtas: 10, harga: 2000, tipe: "per_m3", volume: 10, subtotal: 20000 },
        { batasAtas: 20, harga: 3000, tipe: "per_m3", volume: 10, subtotal: 30000 },
        { batasAtas: null, harga: 5000, tipe: "per_m3", volume: 10, subtotal: 50000 },
      ],
    } as never);
    expect(jumlah(t)).toBe(105000);
  });
  it("iuran rata", () => {
    const t = dok(9, 0, 0, { jenisEntry: "rata", abonemenSnapshot: 5000, total: 20000, subtotalPemakaian: 20000, blokSnapshotList: [] });
    expect(jumlah(t)).toBe(20000);
  });
});

describe("masa nonaktif", () => {
  const anggota = {
    status: "aktif" as const, tanggalTerdaftar: ts("2026-01-10T00:00:00"),
    periodeNonaktif: [{ mulai: ts("2026-03-15T00:00:00"), selesai: ts("2026-07-01T00:00:00") }],
  };
  it("bulan berhenti dan bulan aktif kembali ditagih, bulan di antaranya tidak", () => {
    const hasil = [2, 3, 4, 6, 7, 8].map((b) => isMemberTerdaftarSaatPeriode(anggota, b, 2026));
    expect(hasil).toEqual([true, true, false, false, true, true]);
  });
  it("isian masa nonaktif diperiksa", () => {
    expect(periksaPeriode([{ mulai: "2026-03-01", selesai: "2026-07-01" }], "2026-01-10")).toBeNull();
    expect(periksaPeriode([{ mulai: "2026-07-01", selesai: "2026-03-01" }], "2026-01-10")).not.toBeNull();
    expect(periksaPeriode([{ mulai: "2025-01-01", selesai: "2026-03-01" }], "2026-01-10")).not.toBeNull();
    expect(periksaPeriode([{ mulai: "", selesai: "2026-03-01" }], "")).not.toBeNull();
  });
});

describe("rekap", () => {
  it("pembayaran pelanggan yang kemudian pindah tetap terhitung; yang belum dientry bukan Ditagih", () => {
    const members = [
      { id: "m1", nama: "A", nomorSambungan: "001", status: "pindah" },
      { id: "m2", nama: "B", nomorSambungan: "002", status: "aktif", tanggalTerdaftar: ts("2026-01-01T00:00:00") },
    ] as unknown as Member[];
    const bayar = { memberId: "m1", memberNama: "A", bulan: 9, tahun: 2026, total: 20000, pemakaian: 0, status: "lunas" } as Tagihan;
    const rows = buildRekapRows([bayar], members, 9, 2026, 9, 2026);
    expect(rows.map((r) => [r.nama, r.total, !!r.tanpaDokumen])).toEqual([["A", 20000, false], ["B", 0, true]]);
  });
});

it("tanggal hari ini memakai jam perangkat, bukan UTC", () => {
  expect(hariIniLokal(new Date(2026, 8, 1, 3, 0))).toBe("2026-09-01");
});
