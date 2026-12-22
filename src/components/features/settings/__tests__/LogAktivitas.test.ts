// src/components/features/settings/__tests__/LogAktivitas.test.ts
// v1.8.0 Tahap 3 — T10: lima aksi baru di ACTION_META + penyusun teks log (murni) + pencatat yang aman. SPEC §7.2.
import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({ saveActivityLog: vi.fn() }));
vi.mock("@/lib/db", () => ({ saveActivityLog: h.saveActivityLog }));

import { ACTION_META, getActionMeta } from "../../log/LogItem";
import {
  bandingInfoOrganisasi, catatLogAman, detailBackup, detailDusunRT, detailInfoOrganisasi,
  ringkasBackup,
} from "../logAktivitas";

describe("T10 · ACTION_META memuat kelima aksi baru dengan label rapi (bukan nama mentah)", () => {
  const harapan: Record<string, string> = {
    ubah_mode_tunggakan: "Ubah Mode Tunggakan",
    ubah_dusun_rt: "Ubah Dusun dan RT",
    ubah_info_organisasi: "Ubah Info Organisasi",
    export_backup: "Export Backup",
    import_backup: "Import Backup",
  };

  for (const [kode, label] of Object.entries(harapan)) {
    it(`${kode} → "${label}"`, () => {
      expect(ACTION_META[kode]).toBeDefined();
      expect(getActionMeta(kode).label).toBe(label);
    });
  }

  it("ikon yang dipakai sudah ada di peta ikon LogItem (tidak jatuh ke ikon bawaan karena salah nama)", () => {
    const ikonSah = ["Settings", "FileText", "RotateCcw"];
    for (const kode of Object.keys(harapan)) expect(ikonSah).toContain(ACTION_META[kode].icon);
  });
});

describe("T10 · detailDusunRT (nilai dusun/RT adalah teks bebas, tanpa awalan tambahan)", () => {
  it("lima jenis aksi", () => {
    expect(detailDusunRT({ jenis: "tambah-dusun", dusun: "Dusun Krajan" })).toBe("Tambah dusun: Dusun Krajan");
    expect(detailDusunRT({ jenis: "ubah-dusun", dari: "Krajan", ke: "Krajan Barat" })).toBe("Ubah nama dusun: Krajan → Krajan Barat");
    expect(detailDusunRT({ jenis: "tambah-rt", dusun: "Krajan", rt: "RT 01" })).toBe("Tambah RT: RT 01 (dusun: Krajan)");
    expect(detailDusunRT({ jenis: "hapus-rt", dusun: "Krajan", rt: "001" })).toBe("Hapus RT: 001 (dusun: Krajan)");
  });

  it("hapus dusun menyebut jumlah RT yang ikut terhapus hanya bila ada", () => {
    expect(detailDusunRT({ jenis: "hapus-dusun", dusun: "Krajan", jumlahRT: 3 })).toBe("Hapus dusun: Krajan (beserta 3 RT)");
    expect(detailDusunRT({ jenis: "hapus-dusun", dusun: "Krajan", jumlahRT: 0 })).toBe("Hapus dusun: Krajan");
  });
});

describe("T10 · info organisasi: hanya NAMA field yang berubah", () => {
  const lama = { namaOrganisasi: "HIPPAM A", desa: "Karang Sengon", kecamatan: "Klabang" };

  it("tidak ada perubahan → daftar kosong", () => {
    expect(bandingInfoOrganisasi(lama, { ...lama })).toEqual([]);
  });

  it("urutan tetap Nama Organisasi, Desa, Kecamatan", () => {
    expect(bandingInfoOrganisasi(lama, { namaOrganisasi: "HIPPAM B", desa: "Karang Sengon", kecamatan: "Lain" }))
      .toEqual(["Nama Organisasi", "Kecamatan"]);
  });

  it("teks log tidak memuat isi baru maupun lama", () => {
    const berubah = bandingInfoOrganisasi(lama, { ...lama, namaOrganisasi: "RAHASIA BARU" });
    const teks = detailInfoOrganisasi(berubah);
    expect(teks).toBe("Info organisasi diubah: Nama Organisasi");
    expect(teks).not.toContain("RAHASIA");
    expect(teks).not.toContain("HIPPAM A");
  });
});

describe("T10 · backup: hanya JUMLAH dokumen", () => {
  const isi = {
    members: [{ id: "m1", email: "pelanggan@rahasia.id" }, { id: "m2" }],
    tagihan: [{ id: "t1" }],
    operasional: [{ id: "o1", label: "Gaji" }],
    hargaHistory: [{ id: "h1" }],
    activityLog: [{ id: "l1", user: "admin@airku.id" }, { id: "l2" }, { id: "l3" }],
  };

  it("ringkasBackup menghitung per koleksi; koleksi yang tidak ada dihitung 0", () => {
    expect(ringkasBackup(isi)).toEqual({ pelanggan: 2, tagihan: 1, pengeluaran: 1, riwayatTarif: 1, log: 3 });
    expect(ringkasBackup({ members: [{}], tagihan: [] })).toEqual({ pelanggan: 1, tagihan: 0, pengeluaran: 0, riwayatTarif: 0, log: 0 });
  });

  it("teks export/import memuat total dan rincian, tanpa isi apa pun", () => {
    const r = ringkasBackup(isi);
    expect(detailBackup("export", r)).toBe("Export backup: 8 dokumen (pelanggan 2, tagihan 1, pengeluaran 1, riwayat tarif 1, log 3)");
    expect(detailBackup("import", r)).toBe("Import backup: 8 dokumen (pelanggan 2, tagihan 1, pengeluaran 1, riwayat tarif 1, log 3)");
    for (const teks of [detailBackup("export", r), detailBackup("import", r)]) {
      expect(teks).not.toContain("@");
      expect(teks).not.toContain("rahasia");
      expect(teks).not.toContain("Gaji");
    }
  });
});

describe("T10 · catatLogAman: log yang gagal tidak pernah menggagalkan pemanggil", () => {
  beforeEach(() => { h.saveActivityLog.mockReset(); });

  it("berhasil → true; email dan peran pelaku diteruskan apa adanya", async () => {
    h.saveActivityLog.mockResolvedValue(undefined);
    await expect(catatLogAman("export_backup", "d", { email: "admin@airku.id", role: "admin" })).resolves.toBe(true);
    expect(h.saveActivityLog).toHaveBeenCalledWith("export_backup", "d", "admin@airku.id", "admin");
  });

  it("tanpa userRole → email dan peran kosong (pola TarifSection)", async () => {
    h.saveActivityLog.mockResolvedValue(undefined);
    await catatLogAman("ubah_dusun_rt", "d", null);
    expect(h.saveActivityLog).toHaveBeenCalledWith("ubah_dusun_rt", "d", "", "");
  });

  it("saveActivityLog menolak → tidak melempar, mengembalikan false, galat dicatat ke konsol", async () => {
    h.saveActivityLog.mockRejectedValue(new Error("offline"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(catatLogAman("import_backup", "d", { email: "a@b.c", role: "admin" })).resolves.toBe(false);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
