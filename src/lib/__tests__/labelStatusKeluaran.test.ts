// src/lib/__tests__/labelStatusKeluaran.test.ts
// v1.8.1 Tahap 5 — T14 (SPEC §17.6, P5): istilah status SERAGAM di semua keluaran.
// Istilah baku: Lunas · Ditagih · Menunggak · Perlu Dientry · Belum Periode. Dibuktikan: (a) pelabel murni untuk SEMUA
// kombinasi status × ada-dokumen × fase; (b) teks WA dan PDF struk memakai pelabel itu; (c) PDF Rekap bulanan, PDF Rekap
// rentang, dan Excel memakai SATU pelabel baris; (d) "BELUM DIENTRY" dan "Belum Bayar" tak ada lagi di kode keluaran.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const h = vi.hoisted(() => ({ teks: [] as string[], save: vi.fn() }));

// jsPDF tiruan: mencatat SEMUA teks yang digambar; metode lain tak berbuat apa-apa.
vi.mock("jspdf", () => {
  class PdfTiruan {
    constructor() {
      return new Proxy(this, {
        get: (_t, p) => {
          if (p === "text") return (t: unknown) => { h.teks.push(Array.isArray(t) ? t.join(" ") : String(t)); };
          if (p === "output") return () => new Blob(["pdf"]);
          if (p === "save") return h.save;
          if (p === "splitTextToSize") return (t: string) => [t];
          if (p === "getTextWidth") return () => 10;
          if (p === "internal") return { pageSize: { getWidth: () => 297, getHeight: () => 210 } };
          return () => undefined;
        },
      });
    }
  }
  return { jsPDF: PdfTiruan };
});

import {
  labelStatusDokumen, labelStatusBaris, buildWaTextTagihan, generatePdfTagihan, downloadPdfRekap, downloadPdfRekapRange,
} from "../export";
import { TANGGAL_MULAI_PERIODE_TAGIHAN } from "../constants";
import { getBatasMenunggakTanggal, getStatusTampil, getFasePeriodeTagihan } from "../helpers";
import type { Tagihan, RekapRow } from "@/types";

// September 2026 (30 hari): batas menunggak = 29; periode mulai 20.
const BELUM_PERIODE = new Date(2026, 8, TANGGAL_MULAI_PERIODE_TAGIHAN - 1);
const PERIODE = new Date(2026, 8, TANGGAL_MULAI_PERIODE_TAGIHAN);
const LEWAT_BATAS = new Date(2026, 8, getBatasMenunggakTanggal(9, 2026));
const FASE: [string, Date][] = [["belum-periode", BELUM_PERIODE], ["periode", PERIODE], ["lewat-batas", LEWAT_BATAS]];

const detik = (d: Date) => ({ seconds: Math.floor(d.getTime() / 1000) });
const dok = (status: "lunas" | "belum", virtual = false, bulan = 9, tahun = 2026): Tagihan =>
  ({
    id: "t1", memberId: "m1", memberNama: "Budi Santoso", memberNomorSambungan: "001", memberDusun: "Krajan", memberRT: "01",
    bulan, tahun, nomorTagihan: "TAG-202609-001", meterAwal: 10, meterAkhir: 20, pemakaian: 10, hargaHistoryId: "h1",
    abonemenSnapshot: 5000, hargaBlok1Snapshot: 1000, batasBlokSnapshot: 10, hargaBlok2Snapshot: 2000,
    subtotalBlok1: 10000, subtotalBlok2: 0, subtotalPemakaian: 10000, total: 15000, status,
    tanggalBayar: status === "lunas" ? detik(new Date(2026, 8, 5)) : null, tanggalEntry: detik(new Date(2026, 8, 2)),
    entryOleh: "admin@airku.id", catatan: virtual ? "belum-dientry" : "",
  } as unknown as Tagihan);

afterEach(() => { vi.useRealTimers(); });

describe("T14a — labelStatusDokumen: semua kombinasi status × dokumen × fase", () => {
  // [status, virtual(tanpa dokumen), fase] → label
  const MATRIKS: [string, "lunas" | "belum", boolean, string, string][] = [
    ["lunas · ada dokumen · belum-periode", "lunas", false, "belum-periode", "LUNAS"],
    ["lunas · ada dokumen · periode", "lunas", false, "periode", "LUNAS"],
    ["lunas · ada dokumen · lewat-batas", "lunas", false, "lewat-batas", "LUNAS"],
    ["belum · ada dokumen · belum-periode", "belum", false, "belum-periode", "DITAGIH - BELUM BAYAR"],
    ["belum · ada dokumen · periode", "belum", false, "periode", "DITAGIH - BELUM BAYAR"],
    ["belum · ada dokumen · lewat-batas", "belum", false, "lewat-batas", "MENUNGGAK - BELUM BAYAR"],
    ["belum · TANPA dokumen · belum-periode", "belum", true, "belum-periode", "BELUM PERIODE"],
    ["belum · TANPA dokumen · periode", "belum", true, "periode", "PERLU DIENTRY"],
    ["belum · TANPA dokumen · lewat-batas", "belum", true, "lewat-batas", "PERLU DIENTRY"],
  ];
  it.each(MATRIKS)("%s → %s", (_n, status, virtual, fase, label) => {
    const sekarang = FASE.find(([f]) => f === fase)![1];
    expect(labelStatusDokumen(dok(status, virtual), sekarang)).toBe(label);
  });

  it("bulan lampau → lewat-batas; bulan depan → belum-periode (terhadap tanggal sekarang)", () => {
    expect(labelStatusDokumen(dok("belum", false, 8, 2026), PERIODE)).toBe("MENUNGGAK - BELUM BAYAR");
    expect(labelStatusDokumen(dok("belum", false, 10, 2026), PERIODE)).toBe("DITAGIH - BELUM BAYAR");
    expect(labelStatusDokumen(dok("belum", true, 10, 2026), PERIODE)).toBe("BELUM PERIODE");
    expect(labelStatusDokumen(dok("belum", false, 12, 2025), PERIODE)).toBe("MENUNGGAK - BELUM BAYAR");
  });

  it("diturunkan dari getStatusTampil: kata dasarnya SAMA dengan label baku (tidak ada istilah sendiri)", () => {
    for (const [, sekarang] of FASE) {
      const fase = getFasePeriodeTagihan(9, 2026, sekarang.getMonth() + 1, sekarang.getFullYear(), sekarang.getDate());
      const baku = getStatusTampil("belum", true, fase).label.toUpperCase();
      expect(labelStatusDokumen(dok("belum"), sekarang)).toBe(`${baku} - BELUM BAYAR`);
    }
  });

  it("tanggal bawaan = hari ini (tanpa argumen)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(LEWAT_BATAS);
    expect(labelStatusDokumen(dok("belum"))).toBe("MENUNGGAK - BELUM BAYAR");
    vi.setSystemTime(BELUM_PERIODE);
    expect(labelStatusDokumen(dok("belum"))).toBe("DITAGIH - BELUM BAYAR");
  });
});

describe("T14b — labelStatusBaris (Rekap)", () => {
  it.each([
    ["lunas", false, "Lunas"], ["lunas", true, "Lunas"], ["belum", false, "Ditagih"], ["belum", true, "Menunggak"],
  ] as const)("status %s, menunggak %s → %s", (status, menunggak, label) => {
    expect(labelStatusBaris({ status, menunggak })).toBe(label);
  });
});

describe("T14c — teks WA satu tagihan", () => {
  const barisStatus = (t: Tagihan, sekarang: Date) => {
    vi.useFakeTimers(); vi.setSystemTime(sekarang);
    const teks = buildWaTextTagihan(t, "HIPPAM Karang Sengon");
    return teks.split("\n").find((l) => l.startsWith("Status: "));
  };
  it.each([
    ["LUNAS", dok("lunas"), PERIODE, "Status: LUNAS"],
    ["DITAGIH", dok("belum"), PERIODE, "Status: DITAGIH - BELUM BAYAR"],
    ["MENUNGGAK", dok("belum"), LEWAT_BATAS, "Status: MENUNGGAK - BELUM BAYAR"],
    ["PERLU DIENTRY", dok("belum", true), PERIODE, "Status: PERLU DIENTRY"],
    ["BELUM PERIODE", dok("belum", true), BELUM_PERIODE, "Status: BELUM PERIODE"],
  ])("%s", (_n, t, sekarang, harap) => {
    expect(barisStatus(t, sekarang)).toBe(harap);
  });
  it("tidak lagi memuat 'Status: BELUM BAYAR' polos maupun 'BELUM DIENTRY'", () => {
    for (const [, sekarang] of FASE) {
      for (const t of [dok("lunas"), dok("belum"), dok("belum", true)]) {
        vi.useFakeTimers(); vi.setSystemTime(sekarang);
        const teks = buildWaTextTagihan(t, "X");
        expect(teks).not.toMatch(/Status: BELUM BAYAR\b/);
        expect(teks).not.toContain("BELUM DIENTRY");
      }
    }
  });
});

describe("T14d — PDF (jsPDF tiruan mencatat teks yang digambar)", () => {
  beforeEach(() => { h.teks.length = 0; h.save.mockClear(); });
  const SET = { namaOrganisasi: "HIPPAM Karang Sengon", desa: "Karang Sengon", kecamatan: "Klabang" };

  it.each([
    ["LUNAS", dok("lunas"), PERIODE],
    ["DITAGIH - BELUM BAYAR", dok("belum"), PERIODE],
    ["MENUNGGAK - BELUM BAYAR", dok("belum"), LEWAT_BATAS],
    ["PERLU DIENTRY", dok("belum", true), PERIODE],
    ["BELUM PERIODE", dok("belum", true), BELUM_PERIODE],
  ])("PDF struk: label status %s digambar tepat sekali, 'BELUM DIENTRY' tidak", async (label, t, sekarang) => {
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(sekarang);
    await generatePdfTagihan(t, SET);
    expect(h.teks.filter((x) => x === label)).toHaveLength(1);
    expect(h.teks.some((x) => /BELUM DIENTRY/i.test(x))).toBe(false);
  });

  const BARIS: RekapRow[] = [
    { nama: "A", nomorSambungan: "001", dusun: "Krajan", rt: "01", pemakaian: 10, total: 15000, status: "lunas", menunggak: false, bulan: 9, tahun: 2026 },
    { nama: "B", nomorSambungan: "002", dusun: "Krajan", rt: "01", pemakaian: 12, total: 17000, status: "belum", menunggak: false, bulan: 9, tahun: 2026 },
    { nama: "C", nomorSambungan: "003", dusun: "Krajan", rt: "02", pemakaian: 8, total: 13000, status: "belum", menunggak: true, bulan: 9, tahun: 2026 },
  ];

  it("PDF Rekap bulanan: Lunas · Ditagih · Menunggak (sama dengan rentang dan Excel); tak ada 'Belum Bayar'", async () => {
    await downloadPdfRekap(BARIS, "September 2026", SET, 0);
    expect(h.save).toHaveBeenCalledTimes(1);
    for (const l of ["Lunas", "Ditagih", "Menunggak"]) expect(h.teks.filter((x) => x === l)).toHaveLength(1);
    expect(h.teks.some((x) => /Belum Bayar/i.test(x))).toBe(false);
  });

  it("PDF Rekap rentang: istilah yang sama per baris detail", async () => {
    await downloadPdfRekapRange(BARIS, { kind: "bulan", bulan: 9, tahun: 2026 }, SET);
    expect(h.save).toHaveBeenCalledTimes(1);
    for (const l of ["Lunas", "Ditagih", "Menunggak"]) expect(h.teks.filter((x) => x === l).length).toBeGreaterThanOrEqual(1);
    expect(h.teks.some((x) => /Belum Bayar/i.test(x))).toBe(false);
  });
});

describe("T14e — pindai kode keluaran", () => {
  const kode = readFileSync(join(__dirname, "..", "export.ts"), "utf-8");
  it("'BELUM DIENTRY' dan 'Belum Bayar' tidak muncul lagi di export.ts", () => {
    expect(kode).not.toMatch(/BELUM DIENTRY/i);
    expect(kode).not.toMatch(/"Belum Bayar"|'Belum Bayar'|`Belum Bayar`|"BELUM BAYAR"/);
  });
  it("tiga keluaran Rekap (PDF bulanan, PDF rentang, Excel) memakai SATU pelabel baris", () => {
    expect((kode.match(/labelStatusBaris\(row\)/g) ?? []).length).toBe(3);
    expect(kode).not.toMatch(/row\.menunggak \? "Menunggak" : "Ditagih"[^\n]*\n[^\n]*labelStatusBaris/); // tak ada salinan ternary lama
    expect((kode.match(/"Lunas" : row\.menunggak/g) ?? []).length).toBe(1); // hanya di dalam labelStatusBaris
  });
  it("PDF struk dan teks WA memakai labelStatusDokumen", () => {
    expect((kode.match(/labelStatusDokumen\(tagihan\)/g) ?? []).length).toBe(2);
  });
});
