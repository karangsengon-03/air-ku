// src/components/features/entry/__tests__/LogTangguh.test.tsx
// v1.8.1 Tahap 5 — T12 (SPEC §17.3, P2): wiring NYATA tiga titik log halaman Entry:
// entry_bayar/entry_tagihan (simpan), hapus_entry, tandai_lunas. Alur UI sungguhan: pilih pelanggan → aksi → dialog konfirmasi.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

const h = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  showConfirm: vi.fn(),
  getLastMeter: vi.fn(),
  saveTagihan: vi.fn(),
  getLatestHargaHistoryId: vi.fn(),
  deleteTagihan: vi.fn(),
  updateTagihanStatus: vi.fn(),
  saveActivityLog: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/store/useAppStore", () => ({ useAppStore: () => h.state }));
vi.mock("@/lib/db", () => ({
  getLastMeter: h.getLastMeter,
  saveTagihan: h.saveTagihan,
  getLatestHargaHistoryId: h.getLatestHargaHistoryId,
  deleteTagihan: h.deleteTagihan,
  updateTagihanStatus: h.updateTagihanStatus,
  saveActivityLog: h.saveActivityLog,
}));
vi.mock("@/lib/toast", () => ({ toast: h.toast }));
vi.mock("@/lib/export", () => ({ shareTagihan: vi.fn(), downloadPdfTagihan: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/entry" }));

import EntryView from "../EntryView";

const PELAKU = { uid: "u1", email: "admin@airku.id", role: "admin", nama: "Admin" };
const detik = (d: Date) => ({ seconds: Math.floor(d.getTime() / 1000) });
const MEMBER_BARU = { id: "m1", nama: "Budi Santoso", nomorSambungan: "001", dusun: "Krajan", rt: "01", status: "aktif", tanggalTerdaftar: detik(new Date(2026, 0, 10)) };
const MEMBER_ADA = { id: "m2", nama: "Siti Aminah", nomorSambungan: "002", dusun: "Krajan", rt: "02", status: "aktif", tanggalTerdaftar: detik(new Date(2026, 0, 10)) };
const TAGIHAN_ADA = {
  id: "t2", memberId: "m2", memberNama: "Siti Aminah", nomorTagihan: "TAG-202609-002", bulan: 9, tahun: 2026,
  meterAwal: 0, meterAkhir: 0, pemakaian: 0, total: 25000, status: "belum", tanggalEntry: detik(new Date(2026, 8, 2)),
};
const SETTINGS = {
  globalLock: false, abonemen: 5000, hargaBlok1: 1000, batasBlok: 10, hargaBlok2: 2000,
  modeTarif: "per_pelanggan", modePembayaran: "per_member",
};

beforeEach(() => {
  vi.clearAllMocks();
  h.state = {
    settings: SETTINGS, activeBulan: 9, activeTahun: 2026, userRole: PELAKU, showConfirm: h.showConfirm,
    members: [MEMBER_BARU, MEMBER_ADA], tagihan: [TAGIHAN_ADA],
  };
  h.getLastMeter.mockResolvedValue(null);
  h.getLatestHargaHistoryId.mockResolvedValue("h1");
  h.saveTagihan.mockResolvedValue(undefined);
  h.deleteTagihan.mockResolvedValue(undefined);
  h.updateTagihanStatus.mockResolvedValue(undefined);
  h.saveActivityLog.mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const pilih = (nama: string) => fireEvent.click(screen.getByRole("button", { name: new RegExp(nama) }));
const jalankanKonfirmasi = async () => {
  await waitFor(() => expect(h.showConfirm).toHaveBeenCalledTimes(1));
  await act(async () => { await h.showConfirm.mock.calls[0][2](); });
};

// ─── simpan entry (entry_bayar) ──────────────────────────────────────────────
describe("Entry · simpan (entry_bayar)", () => {
  async function simpan() {
    render(<EntryView />);
    pilih("Budi Santoso");
    fireEvent.change(screen.getByPlaceholderText(/25 = Rp 25.000/), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: /Simpan/ }));
    await jalankanKonfirmasi();
  }

  it("log berhasil: sekali, kode entry_bayar, teks dan pelaku sama; hasil simpan tampil (langkah 3)", async () => {
    await simpan();
    expect(h.saveTagihan).toHaveBeenCalledTimes(1);
    expect(h.saveActivityLog).toHaveBeenCalledTimes(1);
    const [aksi, detail, email, peran] = h.saveActivityLog.mock.calls[0];
    expect(aksi).toBe("entry_bayar");
    expect(detail).toMatch(/^Iuran rata Budi Santoso — September 2026 — Rp\s?30\.000 \[LUNAS\]$/);
    expect([email, peran]).toEqual(["admin@airku.id", "admin"]);
    expect(h.toast.success).toHaveBeenCalledWith("Budi Santoso — Entry lunas berhasil!");
    expect(screen.getByRole("img", { name: "Langkah 3 dari 3" })).toBeInTheDocument();
  });

  it("log MENOLAK → entry TETAP tersimpan: toast sukses, lanjut ke langkah 3, tanpa toast galat, tanpa simpan ganda", async () => {
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    await simpan();
    expect(h.saveTagihan).toHaveBeenCalledTimes(1);
    expect(h.toast.success).toHaveBeenCalledWith("Budi Santoso — Entry lunas berhasil!");
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(screen.getByRole("img", { name: "Langkah 3 dari 3" })).toBeInTheDocument();
  });

  it("log MENGGANTUNG → tidak menunggu: lanjut ke langkah 3", async () => {
    h.saveActivityLog.mockImplementation(() => new Promise(() => {}));
    await simpan();
    expect(h.toast.success).toHaveBeenCalledWith("Budi Santoso — Entry lunas berhasil!");
    expect(screen.getByRole("img", { name: "Langkah 3 dari 3" })).toBeInTheDocument();
  });
});

// ─── hapus entry (hapus_entry) ───────────────────────────────────────────────
describe("Entry · hapus (hapus_entry)", () => {
  async function hapus() {
    render(<EntryView />);
    pilih("Siti Aminah");
    fireEvent.click(screen.getByRole("button", { name: /Hapus Entry/ }));
    await jalankanKonfirmasi();
  }

  it("log berhasil: sekali, kode hapus_entry, teks dan pelaku sama; kembali ke pilih pelanggan", async () => {
    await hapus();
    expect(h.deleteTagihan).toHaveBeenCalledWith("t2");
    expect(h.saveActivityLog).toHaveBeenCalledTimes(1);
    expect(h.saveActivityLog).toHaveBeenCalledWith("hapus_entry", expect.stringMatching(/^Hapus entry: Siti Aminah — September 2026 \(Rp\s25\.000, belum bayar\)$/), "admin@airku.id", "admin");
    expect(h.toast.success).toHaveBeenCalledWith(expect.stringMatching(/^Entry dihapus — status kembali /));
    expect(screen.getByRole("img", { name: "Langkah 1 dari 3" })).toBeInTheDocument();
  });

  it("log MENOLAK → entry TETAP terhapus: toast sukses, kembali ke langkah 1, tanpa toast galat", async () => {
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    await hapus();
    expect(h.deleteTagihan).toHaveBeenCalledTimes(1);
    expect(h.toast.success).toHaveBeenCalledWith(expect.stringMatching(/^Entry dihapus/));
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(screen.getByRole("img", { name: "Langkah 1 dari 3" })).toBeInTheDocument();
  });

  it("log MENGGANTUNG → tidak menunggu: kembali ke langkah 1", async () => {
    h.saveActivityLog.mockImplementation(() => new Promise(() => {}));
    await hapus();
    expect(screen.getByRole("img", { name: "Langkah 1 dari 3" })).toBeInTheDocument();
  });
});

// ─── tandai lunas (tandai_lunas) ─────────────────────────────────────────────
describe("Entry · tandai lunas (tandai_lunas)", () => {
  async function lunasi() {
    render(<EntryView />);
    pilih("Siti Aminah");
    fireEvent.click(screen.getByRole("button", { name: /Tandai Lunas/ }));
    await jalankanKonfirmasi();
  }

  it("log berhasil: sekali, kode tandai_lunas, teks dan pelaku sama; banner jadi Sudah Lunas", async () => {
    await lunasi();
    expect(h.updateTagihanStatus).toHaveBeenCalledWith("t2", "lunas");
    expect(h.saveActivityLog).toHaveBeenCalledTimes(1);
    expect(h.saveActivityLog).toHaveBeenCalledWith("tandai_lunas", "Siti Aminah — September 2026 (TAG-202609-002)", "admin@airku.id", "admin");
    expect(h.toast.success).toHaveBeenCalledWith("Siti Aminah — Tandai lunas berhasil!");
    expect(screen.getByText("Sudah Lunas")).toBeInTheDocument();
  });

  it("log MENOLAK → status TETAP lunas: toast sukses, banner Sudah Lunas, tanpa toast galat", async () => {
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    await lunasi();
    expect(h.toast.success).toHaveBeenCalledWith("Siti Aminah — Tandai lunas berhasil!");
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(screen.getByText("Sudah Lunas")).toBeInTheDocument();
  });

  it("log MENGGANTUNG → tidak menunggu: banner Sudah Lunas tetap muncul", async () => {
    h.saveActivityLog.mockImplementation(() => new Promise(() => {}));
    await lunasi();
    expect(screen.getByText("Sudah Lunas")).toBeInTheDocument();
  });
});
