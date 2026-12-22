// src/components/features/operasional/__tests__/LogTangguh.test.tsx
// v1.8.1 Tahap 5 — T12 (SPEC §17.3, P2): wiring NYATA titik log Operasional (hapus_operasional, tambah_operasional).

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

const h = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  showConfirm: vi.fn(),
  listenOperasional: vi.fn(),
  deleteOperasional: vi.fn(),
  saveOperasional: vi.fn(),
  saveActivityLog: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/store/useAppStore", () => ({ useAppStore: () => h.state }));
vi.mock("@/lib/db", () => ({
  listenOperasional: h.listenOperasional,
  deleteOperasional: h.deleteOperasional,
  saveOperasional: h.saveOperasional,
  saveActivityLog: h.saveActivityLog,
  Timestamp: { fromDate: (d: Date) => d },
}));
vi.mock("@/lib/toast", () => ({ toast: h.toast }));

import OperasionalView from "../OperasionalView";
import OperasionalForm from "../OperasionalForm";

const PELAKU = { uid: "u1", email: "admin@airku.id", role: "admin", nama: "Admin" };
const OP = { id: "o1", label: "Listrik pompa", nominal: 25_000, tanggal: { seconds: Math.floor(new Date(2026, 8, 5).getTime() / 1000) }, bulan: 9, tahun: 2026, dicatatOleh: "admin@airku.id" };

beforeEach(() => {
  vi.clearAllMocks();
  h.state = {
    activeBulan: 9, activeTahun: 2026, tagihan: [], firebaseUser: { email: "admin@airku.id" }, userRole: PELAKU, showConfirm: h.showConfirm,
  };
  h.listenOperasional.mockImplementation((_b: number, _t: number, cb: (d: unknown[]) => void) => { cb([OP]); return () => {}; });
  h.deleteOperasional.mockResolvedValue(undefined);
  h.saveOperasional.mockResolvedValue(undefined);
  h.saveActivityLog.mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

// ─── hapus_operasional ───────────────────────────────────────────────────────
describe("Operasional · hapus_operasional", () => {
  async function hapus() {
    render(<OperasionalView />);
    fireEvent.click(screen.getByRole("button", { name: "Hapus pengeluaran Listrik pompa" }));
    expect(h.showConfirm).toHaveBeenCalledTimes(1);
    await act(async () => { await h.showConfirm.mock.calls[0][2](); });
  }

  it("log berhasil: sekali, kode hapus_operasional, pelaku email(firebaseUser)+peran(userRole)", async () => {
    await hapus();
    expect(h.deleteOperasional).toHaveBeenCalledWith("o1");
    expect(h.saveActivityLog).toHaveBeenCalledTimes(1);
    const [aksi, detail, email, peran] = h.saveActivityLog.mock.calls[0];
    expect(aksi).toBe("hapus_operasional");
    expect(detail).toMatch(/^Hapus pengeluaran: Listrik pompa — Rp\s?25\.000$/);
    expect([email, peran]).toEqual(["admin@airku.id", "admin"]);
    expect(h.toast.success).toHaveBeenCalledWith("Pengeluaran dihapus.");
  });

  it("log MENOLAK → pengeluaran TETAP terhapus: toast sukses, tanpa toast galat", async () => {
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    await hapus();
    expect(h.toast.success).toHaveBeenCalledWith("Pengeluaran dihapus.");
    expect(h.toast.error).not.toHaveBeenCalled();
  });

  it("log MENGGANTUNG → tidak menunggu", async () => {
    h.saveActivityLog.mockImplementation(() => new Promise(() => {}));
    await hapus();
    expect(h.toast.success).toHaveBeenCalledWith("Pengeluaran dihapus.");
  });
});

// ─── tambah_operasional ──────────────────────────────────────────────────────
describe("Operasional · tambah_operasional", () => {
  async function simpan() {
    const onClose = vi.fn();
    render(<OperasionalForm onClose={onClose} />);
    fireEvent.change(screen.getByLabelText(/Keterangan/), { target: { value: "Listrik pompa" } });
    fireEvent.change(screen.getByLabelText(/Nominal/), { target: { value: "25000" } });
    fireEvent.change(screen.getByLabelText(/Tanggal/), { target: { value: "2026-09-05" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(h.saveOperasional).toHaveBeenCalledTimes(1));
    return onClose;
  }

  it("log berhasil: sekali, kode tambah_operasional, teks dan pelaku sama; formulir ditutup", async () => {
    const onClose = await simpan();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(h.saveActivityLog).toHaveBeenCalledTimes(1);
    const [aksi, detail, email, peran] = h.saveActivityLog.mock.calls[0];
    expect(aksi).toBe("tambah_operasional");
    expect(detail).toMatch(/^Catat pengeluaran: Listrik pompa — Rp\s?25\.000$/);
    expect([email, peran]).toEqual(["admin@airku.id", "admin"]);
    expect(h.toast.success).toHaveBeenCalledWith("Pengeluaran dicatat.");
  });

  it("log MENOLAK → pengeluaran TETAP tersimpan: toast sukses, formulir tertutup, tanpa pesan galat", async () => {
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    const onClose = await simpan();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(h.toast.success).toHaveBeenCalledWith("Pengeluaran dicatat.");
    expect(h.saveOperasional).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/gagal/i)).toBeNull();
  });

  it("log MENGGANTUNG → formulir tertutup tanpa menunggu", async () => {
    h.saveActivityLog.mockImplementation(() => new Promise(() => {}));
    const onClose = await simpan();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(h.toast.success).toHaveBeenCalledWith("Pengeluaran dicatat.");
  });
});
