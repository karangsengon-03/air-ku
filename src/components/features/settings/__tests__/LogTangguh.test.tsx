// src/components/features/settings/__tests__/LogTangguh.test.tsx
// v1.8.1 Tahap 5 — T12 (SPEC §17.3, P2): wiring NYATA titik log di Pengaturan (Tarif, Alokasi Nomor). Keluar: lihat auth/__tests__/DialogKeluar.test.tsx.
// Untuk tiap titik: (a) log berhasil → dipanggil SEKALI dengan kode aksi + pelaku yang sama seperti sebelum v1.8.1;
// (b) log MENOLAK → aksi utama tetap sukses (toast sukses, tanpa toast galat, UI selesai); (c) log MENGGANTUNG → aksi tidak menunggu.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import "@testing-library/jest-dom";

const h = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  updateSettings: vi.fn(),
  saveHargaHistory: vi.fn(),
  getHargaHistoryList: vi.fn(),
  saveActivityLog: vi.fn(),
  signOut: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/store/useAppStore", () => ({ useAppStore: () => h.state }));
vi.mock("@/lib/db", () => ({
  updateSettings: h.updateSettings,
  saveHargaHistory: h.saveHargaHistory,
  getHargaHistoryList: h.getHargaHistoryList,
  saveActivityLog: h.saveActivityLog,
  getRoles: vi.fn(),
  exportBackup: vi.fn(),
  importBackup: vi.fn(),
}));
vi.mock("@/lib/toast", () => ({ toast: h.toast }));
vi.mock("@/lib/firebase", () => ({ auth: { __auth: true }, db: {} }));
vi.mock("firebase/auth", () => ({ signOut: h.signOut }));

import TarifSection from "../TarifSection";
import { AlokasiNomorSection } from "../SettingsSections";

const PELAKU = { uid: "u1", email: "admin@airku.id", role: "admin", nama: "Admin" };
const SETTINGS = {
  abonemen: 5000, hargaBlok1: 1000, batasBlok: 10, hargaBlok2: 2000,
  blokTarif: [{ batasAtas: 10, harga: 1000, tipe: "per_m3" }, { batasAtas: null, harga: 2000, tipe: "per_m3" }],
  modeTarif: "per_pelanggan", modeTarifGlobal: "meter", modePembayaran: "per_member",
  nomorSambunganAkhir: 100,
};

beforeEach(() => {
  vi.clearAllMocks();
  h.state = { userRole: PELAKU, settings: SETTINGS, members: [] };
  h.updateSettings.mockResolvedValue(undefined);
  h.saveHargaHistory.mockResolvedValue(undefined);
  h.getHargaHistoryList.mockResolvedValue([]);
  h.saveActivityLog.mockResolvedValue(undefined);
  h.signOut.mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

// ─── Tarif ───────────────────────────────────────────────────────────────────
describe("Tarif · ubah_tarif", () => {
  async function simpanTarif() {
    const showConfirm = vi.fn();
    render(<TarifSection settings={SETTINGS as never} userRole={PELAKU as never} showConfirm={showConfirm} />);
    fireEvent.click(screen.getByRole("button", { name: /Ubah Tarif/ }));
    fireEvent.click(screen.getByRole("button", { name: /Simpan Tarif/ }));
    expect(showConfirm).toHaveBeenCalledTimes(1);
    await act(async () => { await showConfirm.mock.calls[0][2](); });
  }
  const sudahTertutup = () => {
    expect(screen.queryByRole("button", { name: /Simpan Tarif/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Ubah Tarif/ })).toBeInTheDocument();
  };

  it("log berhasil: sekali, kode ubah_tarif, pelaku email+peran; simpan tarif dan riwayat masing-masing sekali", async () => {
    await simpanTarif();
    expect(h.updateSettings).toHaveBeenCalledTimes(1);
    expect(h.saveHargaHistory).toHaveBeenCalledTimes(1);
    expect(h.saveActivityLog).toHaveBeenCalledTimes(1);
    const [aksi, detail, email, peran] = h.saveActivityLog.mock.calls[0];
    expect(aksi).toBe("ubah_tarif");
    expect(detail).toMatch(/^Tarif diubah: abonemen=.*blok1=.*blok2=.*\(∞\), mode=per_pelanggan$/);
    expect([email, peran]).toEqual(["admin@airku.id", "admin"]);
    expect(h.toast.success).toHaveBeenCalledWith("Tarif 2 blok berhasil disimpan");
    sudahTertutup();
  });

  it("log MENOLAK → tarif TETAP tersimpan: toast sukses, tanpa toast galat, lembar tertutup, tanpa penulisan ganda", async () => {
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    await simpanTarif();
    expect(h.toast.success).toHaveBeenCalledWith("Tarif 2 blok berhasil disimpan");
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(h.updateSettings).toHaveBeenCalledTimes(1);
    expect(h.saveHargaHistory).toHaveBeenCalledTimes(1);
    sudahTertutup();
  });

  it("log MENGGANTUNG (offline) → tarif tidak menunggu: sukses dan lembar tertutup", async () => {
    h.saveActivityLog.mockImplementation(() => new Promise(() => {}));
    await simpanTarif();
    expect(h.toast.success).toHaveBeenCalledWith("Tarif 2 blok berhasil disimpan");
    sudahTertutup();
  });
});

// ─── Alokasi nomor ───────────────────────────────────────────────────────────
describe("Alokasi nomor · ubah_alokasi_nomor", () => {
  async function simpanAlokasi() {
    const showConfirm = vi.fn();
    render(<AlokasiNomorSection showConfirm={showConfirm} />);
    fireEvent.click(screen.getByRole("button", { name: /Ubah/ }));
    fireEvent.change(screen.getByLabelText("Nomor Akhir"), { target: { value: "150" } });
    fireEvent.click(screen.getByRole("button", { name: /Simpan Alokasi/ }));
    expect(showConfirm).toHaveBeenCalledTimes(1);
    await act(async () => { await showConfirm.mock.calls[0][2](); });
  }

  it("log berhasil: sekali dengan kode, teks, dan pelaku yang sama", async () => {
    await simpanAlokasi();
    expect(h.updateSettings).toHaveBeenCalledWith({ nomorSambunganAkhir: 150 });
    expect(h.saveActivityLog).toHaveBeenCalledTimes(1);
    expect(h.saveActivityLog).toHaveBeenCalledWith("ubah_alokasi_nomor", "Alokasi nomor sambungan diubah: 001–150", "admin@airku.id", "admin");
    expect(h.toast.success).toHaveBeenCalledWith("Alokasi nomor diperbarui: 001–150");
  });

  it("log MENOLAK → alokasi TETAP tersimpan: toast sukses, tanpa toast galat, mode ubah tertutup", async () => {
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    await simpanAlokasi();
    expect(h.toast.success).toHaveBeenCalledWith("Alokasi nomor diperbarui: 001–150");
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /Simpan Alokasi/ })).toBeNull();
  });

  it("log MENGGANTUNG → tidak menunggu", async () => {
    h.saveActivityLog.mockImplementation(() => new Promise(() => {}));
    await simpanAlokasi();
    expect(h.toast.success).toHaveBeenCalledWith("Alokasi nomor diperbarui: 001–150");
  });
});
