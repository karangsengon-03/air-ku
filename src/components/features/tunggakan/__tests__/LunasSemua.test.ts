// src/components/features/tunggakan/__tests__/LunasSemua.test.ts
// v1.8.0 Tahap 2 — T4: rencana "Tandai Semua Lunas" (murni) · T5: eksekusinya (db di-mock)
// Jalankan: npm test

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => ({
  updateTagihanStatus: vi.fn(),
  saveActivityLog: vi.fn(),
}));

import { updateTagihanStatus, saveActivityLog } from "@/lib/db";
import { isTagihanVirtual, susunRencanaLunasSemua, JUDUL_LUNAS_SEMUA } from "../lunasSemua";
import { jalankanLunasSemua, pesanHasilLunasSemua } from "../jalankanLunasSemua";
import type { Tagihan } from "@/types";

// ─── Pembantu fixture ─────────────────────────────────────────────────────────

const dokumen = (bulan: number, tahun: number, total: number, extra: Partial<Tagihan> = {}): Tagihan =>
  ({
    id: `t-${tahun}-${bulan}`,
    nomorTagihan: `TAG-${tahun}${String(bulan).padStart(2, "0")}-001`,
    memberId: "m1",
    memberNama: "Budi Santoso",
    bulan,
    tahun,
    meterAwal: 10,
    meterAkhir: 20,
    pemakaian: 10,
    total,
    status: "belum",
    ...extra,
  }) as Tagihan;

/** Meniru tagihan turunan UI dari TunggakanView (bulan tanpa dokumen). */
const virtual = (bulan: number, tahun: number): Tagihan =>
  ({
    id: `virtual-m1-${tahun}-${bulan}`,
    nomorTagihan: "",
    memberId: "m1",
    memberNama: "Budi Santoso",
    bulan,
    tahun,
    meterAwal: 0,
    meterAkhir: 0,
    pemakaian: 0,
    total: 0,
    status: "belum",
    catatan: "belum-dientry",
  }) as Tagihan;

const juni = dokumen(6, 2026, 30000);
const juli = dokumen(7, 2026, 40000);
const rencanaDua = () => susunRencanaLunasSemua({ memberNama: "Budi Santoso", tagihan: [juni, juli] });
const rencanaTiga = () =>
  susunRencanaLunasSemua({
    memberNama: "Budi Santoso",
    tagihan: [dokumen(7, 2026, 40000), dokumen(8, 2026, 25000), dokumen(6, 2026, 30000)],
  });
const opsi = { terkunci: false, userEmail: "admin@airku.test", userRole: "admin" };

// ─── T4 — rencana (murni) ────────────────────────────────────────────────────

describe("isTagihanVirtual (T4)", () => {
  it("dokumen nyata → false", () => {
    expect(isTagihanVirtual(juni)).toBe(false);
  });
  it("tagihan turunan UI (id 'virtual-…' + catatan 'belum-dientry') → true", () => {
    expect(isTagihanVirtual(virtual(8, 2026))).toBe(true);
  });
  it("salah satu penanda saja sudah cukup", () => {
    expect(isTagihanVirtual({ id: "virtual-x", catatan: undefined })).toBe(true);
    expect(isTagihanVirtual({ id: "abc", catatan: "belum-dientry" })).toBe(true);
    expect(isTagihanVirtual({ id: undefined, catatan: undefined })).toBe(false);
  });
});

describe("susunRencanaLunasSemua (T4)", () => {
  it("pesan PERSIS format SPEC §6 butir 3 (2 dokumen)", () => {
    const rencana = rencanaDua();
    expect(rencana.pesan).toBe(
      ["Pelanggan: Budi Santoso", "Juni 2026 — Rp 30.000", "Juli 2026 — Rp 40.000", "Total: Rp 70.000"].join("\n")
    );
    expect(rencana.judul).toBe("Tandai Lunas Semua Tagihan");
    expect(rencana.judul).toBe(JUDUL_LUNAS_SEMUA);
  });

  it("urut dari bulan TERLAMA ke terbaru walau masukan acak, termasuk lintas tahun", () => {
    const rencana = susunRencanaLunasSemua({
      memberNama: "Budi Santoso",
      tagihan: [dokumen(2, 2026, 10000), dokumen(12, 2025, 20000), dokumen(1, 2026, 30000), dokumen(11, 2025, 40000)],
    });
    expect(rencana.dokumen.map((t) => `${t.tahun}-${t.bulan}`)).toEqual(["2025-11", "2025-12", "2026-1", "2026-2"]);
    expect(rencana.pesan.split("\n").slice(1, 5)).toEqual([
      "November 2025 — Rp 40.000",
      "Desember 2025 — Rp 20.000",
      "Januari 2026 — Rp 30.000",
      "Februari 2026 — Rp 10.000",
    ]);
  });

  it("total = jumlah nominal dokumen nyata", () => {
    expect(rencanaDua().total).toBe(70000);
    expect(rencanaTiga().total).toBe(95000);
    expect(rencanaTiga().pesan).toContain("Total: Rp 95.000");
  });

  it("bulan tanpa dokumen dikecualikan dari dokumen & total, lalu dicatat sebagai 'tidak ikut dilunasi'", () => {
    const rencana = susunRencanaLunasSemua({
      memberNama: "Budi Santoso",
      tagihan: [juni, juli, virtual(8, 2026)],
    });
    expect(rencana.dokumen).toHaveLength(2);
    expect(rencana.dokumen.some(isTagihanVirtual)).toBe(false);
    expect(rencana.total).toBe(70000);
    expect(rencana.bulanTanpaDokumen).toEqual(["Agustus 2026"]);
    expect(rencana.pesan).toBe(
      [
        "Pelanggan: Budi Santoso",
        "Juni 2026 — Rp 30.000",
        "Juli 2026 — Rp 40.000",
        "Total: Rp 70.000",
        "",
        "Tidak ikut dilunasi (belum dientry, nominal belum ada): Agustus 2026.",
      ].join("\n")
    );
  });

  it("beberapa bulan tanpa dokumen: disebut terlama → terbaru, dipisah koma", () => {
    const rencana = susunRencanaLunasSemua({
      memberNama: "Budi Santoso",
      tagihan: [virtual(9, 2026), juni, juli, virtual(8, 2026)],
    });
    expect(rencana.bulanTanpaDokumen).toEqual(["Agustus 2026", "September 2026"]);
    expect(rencana.pesan.endsWith("Tidak ikut dilunasi (belum dientry, nominal belum ada): Agustus 2026, September 2026.")).toBe(true);
  });

  it("tanpa bulan tanpa dokumen → tidak ada baris 'Tidak ikut dilunasi'", () => {
    expect(rencanaDua().pesan).not.toContain("Tidak ikut dilunasi");
    expect(rencanaDua().bulanTanpaDokumen).toEqual([]);
  });

  it("semua bulan tanpa dokumen → tidak ada dokumen, total 0", () => {
    const rencana = susunRencanaLunasSemua({
      memberNama: "Budi Santoso",
      tagihan: [virtual(7, 2026), virtual(8, 2026)],
    });
    expect(rencana.dokumen).toEqual([]);
    expect(rencana.total).toBe(0);
    expect(rencana.bulanTanpaDokumen).toEqual(["Juli 2026", "Agustus 2026"]);
  });

  it("tidak mengubah urutan/isi masukan", () => {
    const masukan = [juli, virtual(8, 2026), juni];
    const salinan = [...masukan];
    susunRencanaLunasSemua({ memberNama: "Budi Santoso", tagihan: masukan });
    expect(masukan).toEqual(salinan);
  });
});

// ─── T5 — eksekusi (db di-mock) ──────────────────────────────────────────────

describe("jalankanLunasSemua (T5)", () => {
  const mockUpdate = vi.mocked(updateTagihanStatus);
  const mockLog = vi.mocked(saveActivityLog);

  beforeEach(() => {
    vi.resetAllMocks();
    mockUpdate.mockResolvedValue(undefined);
    mockLog.mockResolvedValue(undefined);
  });

  it("N dokumen → N panggilan updateTagihanStatus berurutan (terlama dulu) + N log LUNAS_TUNGGAKAN", async () => {
    const rencana = rencanaTiga();
    const hasil = await jalankanLunasSemua(rencana, opsi);

    expect(hasil).toEqual({ status: "sukses", berhasil: 3, total: 3 });
    expect(mockUpdate.mock.calls).toEqual([
      ["t-2026-6", "lunas"],
      ["t-2026-7", "lunas"],
      ["t-2026-8", "lunas"],
    ]);
    expect(mockLog).toHaveBeenCalledTimes(3);
    expect(mockLog.mock.calls.map((c) => c[0])).toEqual(["LUNAS_TUNGGAKAN", "LUNAS_TUNGGAKAN", "LUNAS_TUNGGAKAN"]);
  });

  it("detail log SAMA dengan penandaan tunggal; email & peran ikut tercatat", async () => {
    await jalankanLunasSemua(rencanaDua(), opsi);
    expect(mockLog.mock.calls[0]).toEqual([
      "LUNAS_TUNGGAKAN",
      `Budi Santoso — Juni 2026 (${juni.nomorTagihan})`,
      "admin@airku.test",
      "admin",
    ]);
    expect(mockLog.mock.calls[1][1]).toBe(`Budi Santoso — Juli 2026 (${juli.nomorTagihan})`);
  });

  it("urutan panggilan bergantian: update₁, log₁, update₂, log₂, …", async () => {
    await jalankanLunasSemua(rencanaDua(), opsi);
    const urutan = [
      mockUpdate.mock.invocationCallOrder[0],
      mockLog.mock.invocationCallOrder[0],
      mockUpdate.mock.invocationCallOrder[1],
      mockLog.mock.invocationCallOrder[1],
    ];
    expect(urutan).toEqual([...urutan].sort((a, b) => a - b));
  });

  it("gagal di dokumen ke-2 (status) → BERHENTI; dokumen ke-3 tidak disentuh; jumlah berhasil benar", async () => {
    mockUpdate.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("jaringan putus"));
    const hasil = await jalankanLunasSemua(rencanaTiga(), opsi);

    expect(hasil.status).toBe("gagal");
    expect(hasil.berhasil).toBe(1);
    expect(hasil.total).toBe(3);
    expect(hasil.gagalPada?.id).toBe("t-2026-7");
    expect(mockUpdate).toHaveBeenCalledTimes(2);
    expect(mockLog).toHaveBeenCalledTimes(1);
    expect(pesanHasilLunasSemua(hasil)).toEqual({
      tipe: "galat",
      teks: "Gagal pada Juli 2026. 1 dari 3 tagihan sudah lunas.",
    });
  });

  it("gagal di dokumen pertama → berhasil 0, tidak ada log", async () => {
    mockUpdate.mockRejectedValueOnce(new Error("ditolak"));
    const hasil = await jalankanLunasSemua(rencanaTiga(), opsi);
    expect(hasil).toMatchObject({ status: "gagal", berhasil: 0, total: 3 });
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(mockLog).not.toHaveBeenCalled();
    expect(pesanHasilLunasSemua(hasil).teks).toBe("Gagal pada Juni 2026. 0 dari 3 tagihan sudah lunas.");
  });

  // v1.8.1 Tahap 5 (P2, SPEC §17.3): perilaku Tahap 2 "log gagal → berhenti" SENGAJA diubah. Log yang gagal atau
  // tertunda tidak boleh menggagalkan/menghentikan aksi utama. (Uji Tahap 2 yang digantikan: status "gagal",
  // berhasil 2, berhenti sebelum dokumen ke-3.)
  it("log gagal setelah status berhasil → proses TIDAK berhenti; semua dokumen lunas, hasil sukses", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockLog.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("log gagal"));
    const hasil = await jalankanLunasSemua(rencanaTiga(), opsi);
    expect(hasil).toEqual({ status: "sukses", berhasil: 3, total: 3 });
    expect(mockUpdate).toHaveBeenCalledTimes(3);
    expect(mockLog).toHaveBeenCalledTimes(3); // log tetap DICOBA untuk tiap dokumen
    expect(pesanHasilLunasSemua(hasil)).toEqual({ tipe: "sukses", teks: "3 tagihan ditandai lunas." });
    spy.mockRestore();
  });

  it("log menggantung (tak pernah selesai) → proses TIDAK menunggu: semua dokumen diproses", async () => {
    mockLog.mockImplementation(() => new Promise(() => {}));
    const hasil = await jalankanLunasSemua(rencanaTiga(), opsi);
    expect(hasil).toEqual({ status: "sukses", berhasil: 3, total: 3 });
    expect(mockUpdate).toHaveBeenCalledTimes(3);
  });

  it("log melempar serentak (bukan promise) → tidak menggagalkan proses", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockLog.mockImplementation(() => { throw new Error("sinkron"); });
    const hasil = await jalankanLunasSemua(rencanaDua(), opsi);
    expect(hasil).toEqual({ status: "sukses", berhasil: 2, total: 2 });
    spy.mockRestore();
  });

  it("terkunci → tidak memanggil db sama sekali", async () => {
    const hasil = await jalankanLunasSemua(rencanaDua(), { ...opsi, terkunci: true });
    expect(hasil).toEqual({ status: "terkunci", berhasil: 0, total: 2 });
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockLog).not.toHaveBeenCalled();
    expect(pesanHasilLunasSemua(hasil).teks).toBe("Aplikasi terkunci. Hubungi admin.");
  });

  it("tanpa dokumen nyata → tidak memanggil db", async () => {
    const rencana = susunRencanaLunasSemua({ memberNama: "Budi Santoso", tagihan: [virtual(7, 2026)] });
    const hasil = await jalankanLunasSemua(rencana, opsi);
    expect(hasil).toEqual({ status: "kosong", berhasil: 0, total: 0 });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("dokumen tanpa id → gagal tanpa memanggil updateTagihanStatus", async () => {
    const tanpaId = dokumen(6, 2026, 30000, { id: undefined });
    const rencana = susunRencanaLunasSemua({ memberNama: "Budi Santoso", tagihan: [tanpaId, juli] });
    const hasil = await jalankanLunasSemua(rencana, opsi);
    expect(hasil).toMatchObject({ status: "gagal", berhasil: 0, total: 2 });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("toast sukses: '{n} tagihan ditandai lunas.'", async () => {
    const hasil = await jalankanLunasSemua(rencanaDua(), opsi);
    expect(pesanHasilLunasSemua(hasil)).toEqual({ tipe: "sukses", teks: "2 tagihan ditandai lunas." });
  });
});
