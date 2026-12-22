// src/components/features/rekap/__tests__/RekapNavigasi.test.tsx
// v1.8.0 Tahap 3 — poin 7: navigasi bulan HANYA lewat pemilih global di Header; Rekap hanya menampilkan
// label periode non-interaktif. Pemilih rentang Export ("Export Lainnya") adalah fitur lain dan harus tetap ada.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";

const h = vi.hoisted(() => ({ setActiveBulanTahun: vi.fn() }));

vi.mock("@/store/useAppStore", () => ({
  useAppStore: () => ({
    settings: { namaOrganisasi: "PAM Al-Hikmah", desa: "Karang Sengon", kecamatan: "Klabang", abonemen: 5000, dusunList: [], rtPerDusun: {} },
    activeBulan: 7, activeTahun: 2026,
    setActiveBulanTahun: h.setActiveBulanTahun,
    userRole: { role: "admin" }, firebaseUser: { email: "pwilda@air.ku" },
    members: [{ id: "m1", nama: "ANGGA", nomorSambungan: "001", status: "aktif", dusun: "Paleran", rt: "005" }],
    membersLoaded: true,
  }),
}));
vi.mock("@/lib/db", () => ({
  getTagihanRekap: vi.fn().mockResolvedValue([]),
  getTotalOperasional: vi.fn().mockResolvedValue(0),
  getTagihanRekapRange: vi.fn().mockResolvedValue([]),
  getAvailableRekapYears: vi.fn().mockResolvedValue([2026]),
}));
vi.mock("@/lib/toast", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import RekapView from "../RekapView";

beforeEach(() => { vi.clearAllMocks(); });

describe("Rekap · satu navigasi bulan (poin 7)", () => {
  it("tidak ada tombol Bulan sebelumnya / Bulan berikutnya", async () => {
    render(<RekapView />);
    await screen.findByRole("button", { name: /export lainnya/i });
    expect(screen.queryByRole("button", { name: /bulan sebelumnya/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /bulan berikutnya/i })).toBeNull();
  });

  it("label periode tampil dari bulan aktif dan bukan tombol; mengetuknya tidak membuka pemilih", async () => {
    render(<RekapView />);
    await screen.findByRole("button", { name: /export lainnya/i });
    const label = screen.getByText("Juli 2026");
    expect(label.closest("button")).toBeNull();
    expect(label.closest(".per-label")?.tagName).toBe("DIV");
    fireEvent.click(label);
    expect(screen.queryByText("Pilih Bulan")).toBeNull();
    expect(h.setActiveBulanTahun).not.toHaveBeenCalled();
  });

  it("pemilih rentang Export tetap ada (fitur lain, tidak dihapus)", async () => {
    render(<RekapView />);
    const tombol = await screen.findByRole("button", { name: /export lainnya/i });
    expect(tombol).toBeInTheDocument();
  });
});
