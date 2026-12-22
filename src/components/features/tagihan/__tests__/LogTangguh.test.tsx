// src/components/features/tagihan/__tests__/LogTangguh.test.tsx
// v1.8.1 Tahap 5 — T12 (SPEC §17.3, P2): wiring NYATA titik log halaman Tagihan (tandai_lunas).

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import "@testing-library/jest-dom";

const h = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  showConfirm: vi.fn(),
  updateTagihanStatus: vi.fn(),
  saveActivityLog: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/store/useAppStore", () => ({ useAppStore: () => h.state }));
vi.mock("@/lib/db", () => ({ updateTagihanStatus: h.updateTagihanStatus, saveActivityLog: h.saveActivityLog }));
vi.mock("@/lib/toast", () => ({ toast: h.toast }));
vi.mock("@/lib/export", () => ({ shareTagihan: vi.fn(), downloadPdfTagihan: vi.fn() }));

import TagihanView from "../TagihanView";

const PELAKU = { uid: "u1", email: "admin@airku.id", role: "admin", nama: "Admin" };
const TAGIHAN = {
  id: "t1", memberId: "m1", memberNama: "Budi Santoso", memberNomorSambungan: "001", memberDusun: "Krajan", memberRT: "01",
  nomorTagihan: "TAG-202609-001", bulan: 9, tahun: 2026, meterAwal: 10, meterAkhir: 20, pemakaian: 10, total: 36000, status: "belum",
};

beforeEach(() => {
  vi.clearAllMocks();
  h.state = { tagihan: [TAGIHAN], activeBulan: 9, activeTahun: 2026, settings: {}, members: [], userRole: PELAKU, showConfirm: h.showConfirm };
  h.updateTagihanStatus.mockResolvedValue(undefined);
  h.saveActivityLog.mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

async function tandaiLunas() {
  render(<TagihanView />);
  fireEvent.click(screen.getByRole("button", { name: /Tandai Lunas/ }));
  expect(h.showConfirm).toHaveBeenCalledTimes(1);
  await act(async () => { await h.showConfirm.mock.calls[0][2](); });
}

describe("Tagihan · tandai_lunas", () => {
  it("log berhasil: sekali, kode tandai_lunas, teks dan pelaku sama; status diperbarui", async () => {
    await tandaiLunas();
    expect(h.updateTagihanStatus).toHaveBeenCalledWith("t1", "lunas");
    expect(h.saveActivityLog).toHaveBeenCalledTimes(1);
    expect(h.saveActivityLog).toHaveBeenCalledWith("tandai_lunas", "Budi Santoso — September 2026 (TAG-202609-001)", "admin@airku.id", "admin");
    expect(h.toast.success).toHaveBeenCalledWith("Budi Santoso — Tandai lunas berhasil!");
  });

  it("log MENOLAK → status TETAP lunas: toast sukses, tanpa toast galat", async () => {
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    await tandaiLunas();
    expect(h.updateTagihanStatus).toHaveBeenCalledTimes(1);
    expect(h.toast.success).toHaveBeenCalledWith("Budi Santoso — Tandai lunas berhasil!");
    expect(h.toast.error).not.toHaveBeenCalled();
  });

  it("log MENGGANTUNG → tidak menunggu: toast sukses tetap muncul", async () => {
    h.saveActivityLog.mockImplementation(() => new Promise(() => {}));
    await tandaiLunas();
    expect(h.toast.success).toHaveBeenCalledWith("Budi Santoso — Tandai lunas berhasil!");
  });

  it("status gagal diperbarui → toast galat dan TIDAK ada log (log hanya untuk aksi yang berhasil)", async () => {
    h.updateTagihanStatus.mockRejectedValue(new Error("jaringan"));
    await tandaiLunas();
    expect(h.toast.error).toHaveBeenCalledWith("Gagal memperbarui status.");
    expect(h.saveActivityLog).not.toHaveBeenCalled();
  });
});
