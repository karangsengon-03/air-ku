// src/components/features/operasional/__tests__/OperasionalView.test.tsx
// v1.8.0 Tahap 3 — poin 7 (satu navigasi bulan) + poin 12 (% dari pendapatan) pada halaman Operasional.
// Store, Firestore, toast, dan form di-mock. Pendapatan = jumlah tagihan lunas di store (bulan aktif).

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

const h = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  listenOperasional: vi.fn(),
}));

vi.mock("@/store/useAppStore", () => ({ useAppStore: () => h.state }));
vi.mock("@/lib/db", () => ({
  listenOperasional: h.listenOperasional,
  deleteOperasional: vi.fn(),
  saveActivityLog: vi.fn(),
}));
vi.mock("@/lib/toast", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("../OperasionalForm", () => ({ default: () => null }));

import OperasionalView from "../OperasionalView";

const detik = (d: Date) => ({ seconds: Math.floor(d.getTime() / 1000) });
const op = (id: string, label: string, nominal: number, hari: number) => ({
  id, label, nominal, tanggal: detik(new Date(2026, 8, hari)), bulan: 9, tahun: 2026, dicatatOleh: "admin@airku.id",
});
const tag = (id: string, status: "lunas" | "belum", total: number) => ({ id, status, total, bulan: 9, tahun: 2026 });

const PENGELUARAN_40RB = [op("o1", "Listrik pompa", 25_000, 5), op("o2", "Perbaikan keran", 15_000, 12)];
const PENGELUARAN_573RB = [op("o1", "Gaji petugas", 300_000, 5), op("o2", "Perbaikan pipa", 175_000, 12), op("o3", "Listrik pompa", 98_000, 20)];
const LUNAS_66RB = [tag("t1", "lunas", 36_000), tag("t2", "belum", 45_000), tag("t3", "lunas", 30_000)];

function pasang(daftar: unknown[] | "memuat", tagihan: unknown[], bulan = 9, tahun = 2026) {
  h.state = {
    activeBulan: bulan, activeTahun: tahun, tagihan,
    firebaseUser: { email: "admin@airku.id" }, userRole: { role: "admin", email: "admin@airku.id" },
    showConfirm: vi.fn(),
  };
  h.listenOperasional.mockImplementation((_b: number, _t: number, cb: (d: unknown[]) => void) => {
    if (daftar !== "memuat") cb(daftar);
    return () => {};
  });
  return render(<OperasionalView />);
}

beforeEach(() => { vi.clearAllMocks(); });

describe("Operasional · satu navigasi bulan (poin 7)", () => {
  it("tidak ada lagi pemilih bulan/tahun di dalam halaman", () => {
    const { container } = pasang(PENGELUARAN_40RB, LUNAS_66RB);
    expect(container.querySelectorAll("select")).toHaveLength(0);
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByLabelText("Bulan")).toBeNull();
    expect(screen.queryByLabelText("Tahun")).toBeNull();
  });

  it("hero memuat label periode (bukan tombol) dari bulan aktif di store", () => {
    pasang(PENGELUARAN_40RB, LUNAS_66RB);
    const label = screen.getByText("Total Pengeluaran — September 2026");
    expect(label.closest("button")).toBeNull();
  });

  it("label mengikuti bulan/tahun aktif (pemilih global di Header)", () => {
    pasang([], LUNAS_66RB, 1, 2027);
    expect(screen.getByText("Total Pengeluaran — Januari 2027")).toBeInTheDocument();
  });
});

describe("Operasional · pil '% dari pendapatan' di hero (poin 12)", () => {
  it("pendapatan 66.000 dan pengeluaran 40.000 → 61% (dibulatkan dari 60,6)", () => {
    pasang(PENGELUARAN_40RB, LUNAS_66RB);
    expect(screen.getByText("61% dari pendapatan")).toBeInTheDocument();
    expect(screen.getByText("2 pengeluaran")).toBeInTheDocument();
  });

  it("di atas 100% tampil apa adanya: 573.000 / 66.000 → 868%", () => {
    pasang(PENGELUARAN_573RB, LUNAS_66RB);
    expect(screen.getByText("868% dari pendapatan")).toBeInTheDocument();
  });

  it("tanpa pendapatan (tidak ada tagihan lunas) → pil persen tidak muncul, pil jumlah tetap", () => {
    pasang(PENGELUARAN_573RB, [tag("t1", "belum", 36_000), tag("t2", "belum", 45_000)]);
    expect(screen.queryByText(/dari pendapatan/)).toBeNull();
    expect(screen.getByText("3 pengeluaran")).toBeInTheDocument();
  });

  it("tagihan bulan ini kosong → pil persen tidak muncul", () => {
    pasang(PENGELUARAN_40RB, []);
    expect(screen.queryByText(/dari pendapatan/)).toBeNull();
  });

  it("pendapatan ada tetapi belum ada pengeluaran → 0% (perilaku sesuai SPEC; ditandai sebagai temuan)", () => {
    pasang([], LUNAS_66RB);
    expect(screen.getByText("0% dari pendapatan")).toBeInTheDocument();
  });

  it("selama 'Memuat…' persen disembunyikan agar tidak sempat tampil 0% yang keliru", () => {
    pasang("memuat", LUNAS_66RB);
    expect(screen.getAllByText("Memuat…").length).toBeGreaterThan(0); // pil hero + keadaan memuat daftar
    expect(screen.queryByText(/dari pendapatan/)).toBeNull();
  });
});
