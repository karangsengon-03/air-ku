import { describe, it, expect } from "vitest";
import { hitungRekapTahunan, kelompokPerTahun } from "../TunggakanRekapTahunan";
import type { Tagihan } from "@/types";

// Tagihan minimal — hanya field yang dipakai fungsi agregat.
const t = (o: Partial<Tagihan> & { memberId: string; bulan: number; tahun: number; total: number }): Tagihan =>
  ({ id: `${o.memberId}-${o.tahun}-${o.bulan}`, ...o }) as Tagihan;

const data: Tagihan[] = [
  t({ memberId: "a", bulan: 11, tahun: 2025, total: 30000 }),
  t({ memberId: "a", bulan: 12, tahun: 2025, total: 35000 }),
  t({ memberId: "a", bulan: 2, tahun: 2026, total: 40000 }),
  t({ memberId: "b", bulan: 12, tahun: 2025, total: 20000 }),
  t({ memberId: "b", bulan: 3, tahun: 2026, total: 0, catatan: "belum-dientry" }),
];

describe("hitungRekapTahunan", () => {
  it("mengelompokkan per tahun (terlama dulu) dengan jumlah pelanggan, bulan, dan nominal", () => {
    const r = hitungRekapTahunan(data);
    expect(r.map((x) => x.tahun)).toEqual([2025, 2026]);
    expect(r[0]).toMatchObject({ jumlahPelanggan: 2, jumlahBulan: 3, totalNominal: 85000, jumlahBelumDientry: 0 });
    expect(r[1]).toMatchObject({ jumlahPelanggan: 2, jumlahBulan: 2, totalNominal: 40000, jumlahBelumDientry: 1 });
  });

  it("daftar kosong → rekap kosong", () => {
    expect(hitungRekapTahunan([])).toEqual([]);
  });
});

describe("kelompokPerTahun", () => {
  it("satu pelanggan: per tahun, bulan berurutan naik, subtotal benar", () => {
    const g = kelompokPerTahun([data[2], data[1], data[0]]);
    expect(g.map((x) => x.tahun)).toEqual([2025, 2026]);
    expect(g[0].tagihan.map((x) => x.bulan)).toEqual([11, 12]);
    expect(g[0].subtotal).toBe(65000);
    expect(g[1].subtotal).toBe(40000);
    expect(g[1].jumlahBulan).toBe(1);
  });

  it("bulan belum dientry dihitung sebagai bulan tetapi tidak menambah nominal", () => {
    const g = kelompokPerTahun([data[3], data[4]]);
    expect(g[1]).toMatchObject({ tahun: 2026, jumlahBulan: 1, subtotal: 0, jumlahBelumDientry: 1 });
  });
});
