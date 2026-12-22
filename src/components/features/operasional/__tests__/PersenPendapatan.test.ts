// src/components/features/operasional/__tests__/PersenPendapatan.test.ts
// v1.8.0 Tahap 3 — T8: "% dari pendapatan bulan ini" (hero Operasional), SPEC §7.4.
import { describe, it, expect } from "vitest";
import { hitungPendapatanLunas, hitungPersenDariPendapatan } from "../persenPendapatan";

describe("T8 · hitungPersenDariPendapatan", () => {
  it("pendapatan 0 → null (hero tidak menampilkan persen)", () => {
    expect(hitungPersenDariPendapatan(573_000, 0)).toBeNull();
    expect(hitungPersenDariPendapatan(0, 0)).toBeNull();
  });

  it("pendapatan negatif atau bukan angka → null", () => {
    expect(hitungPersenDariPendapatan(100, -1)).toBeNull();
    expect(hitungPersenDariPendapatan(100, Number.NaN)).toBeNull();
  });

  it("contoh SPEC: 573.000 / 4.770.000 → 12", () => {
    expect(hitungPersenDariPendapatan(573_000, 4_770_000)).toBe(12);
  });

  it("dibulatkan dengan Math.round: ke atas pada .5 ke atas, ke bawah di bawahnya", () => {
    expect(hitungPersenDariPendapatan(40_000, 66_000)).toBe(61); // 60,606…
    expect(hitungPersenDariPendapatan(30_000, 66_000)).toBe(45); // 45,454…
    expect(hitungPersenDariPendapatan(1, 8)).toBe(13);           // 12,5 → 13
  });

  it("pengeluaran 0 dengan pendapatan > 0 → 0 (bukan null)", () => {
    expect(hitungPersenDariPendapatan(0, 66_000)).toBe(0);
  });

  it("sama dengan pendapatan → 100; di atas 100% tetap angka apa adanya", () => {
    expect(hitungPersenDariPendapatan(66_000, 66_000)).toBe(100);
    expect(hitungPersenDariPendapatan(573_000, 66_000)).toBe(868);
  });
});

describe("T8 · hitungPendapatanLunas (definisi = totalTerkumpul Dashboard)", () => {
  it("hanya menjumlah tagihan berstatus lunas", () => {
    expect(hitungPendapatanLunas([
      { status: "lunas", total: 36_000 },
      { status: "belum", total: 45_000 },
      { status: "lunas", total: 30_000 },
    ])).toBe(66_000);
  });

  it("daftar kosong atau tanpa lunas → 0 (sehingga persen = null)", () => {
    expect(hitungPendapatanLunas([])).toBe(0);
    expect(hitungPendapatanLunas([{ status: "belum", total: 45_000 }])).toBe(0);
    expect(hitungPersenDariPendapatan(10_000, hitungPendapatanLunas([{ status: "belum", total: 45_000 }]))).toBeNull();
  });

  it("total yang tidak ada dianggap 0", () => {
    expect(hitungPendapatanLunas([{ status: "lunas", total: undefined as unknown as number }])).toBe(0);
  });
});
