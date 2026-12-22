// src/components/features/tunggakan/__tests__/TunggakanView.test.tsx
// v1.8.0 Tahap 2 — T5b: wiring NYATA TunggakanView ↔ dialog konfirmasi ↔ eksekusi "Tandai Semua Lunas".
// Store, Firestore, toast, dan export di-mock; tanggal dibekukan ke 29 Sep 2026 (fase lewat-batas).
// Jalankan: npm test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import "@testing-library/jest-dom";

const h = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  showConfirm: vi.fn(),
}));

vi.mock("@/store/useAppStore", () => ({
  useAppStore: () => h.state,
}));

vi.mock("@/lib/db", () => ({
  getAllTagihanEntrySet: vi.fn(),
  getTagihanBelumBayarSebelumBulanIni: vi.fn(),
  updateTagihanStatus: vi.fn(),
  saveActivityLog: vi.fn(),
}));

vi.mock("@/lib/toast", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/lib/export", () => ({
  shareTagihan: vi.fn(),
}));

import {
  getAllTagihanEntrySet,
  getTagihanBelumBayarSebelumBulanIni,
  updateTagihanStatus,
  saveActivityLog,
} from "@/lib/db";
import { toast } from "@/lib/toast";
import TunggakanView from "../TunggakanView";

// ─── Data ────────────────────────────────────────────────────────────────────

const detik = (d: Date) => ({ seconds: Math.floor(d.getTime() / 1000) });

const members = [
  { id: "m1", nama: "Budi Santoso", nomorSambungan: "001", status: "aktif", dusun: "Paleran", rt: "005", tanggalTerdaftar: detik(new Date(2026, 5, 10)) },
  { id: "m2", nama: "Siti Aminah", nomorSambungan: "002", status: "aktif", dusun: "Paleran", rt: "006", tanggalTerdaftar: detik(new Date(2026, 6, 5)) },
];

const dok = (memberId: string, nama: string, bulan: number, total: number) => ({
  id: `t-${memberId}-${bulan}`,
  nomorTagihan: `TAG-2026${String(bulan).padStart(2, "0")}-${memberId}`,
  memberId,
  memberNama: nama,
  memberNomorSambungan: memberId === "m1" ? "001" : "002",
  memberDusun: "Paleran",
  memberRT: "005",
  bulan,
  tahun: 2026,
  meterAwal: 10,
  meterAkhir: 20,
  pemakaian: 10,
  total,
  status: "belum",
  tanggalEntry: detik(new Date(2026, bulan - 1, 22)),
});

const PESAN_BUDI = [
  "Pelanggan: Budi Santoso",
  "Juni 2026 — Rp 30.000",
  "Juli 2026 — Rp 40.000",
  "Total: Rp 70.000",
  "",
  "Tidak ikut dilunasi (belum dientry, nominal belum ada): Agustus 2026, September 2026.",
].join("\n");

const mockEntrySet = vi.mocked(getAllTagihanEntrySet);
const mockBelum = vi.mocked(getTagihanBelumBayarSebelumBulanIni);
const mockUpdate = vi.mocked(updateTagihanStatus);
const mockLog = vi.mocked(saveActivityLog);

function aturStore(override: Record<string, unknown> = {}) {
  h.state = {
    settings: { globalLock: false, namaOrganisasi: "PAM Uji", abonemen: 5000 },
    activeBulan: 9,
    activeTahun: 2026,
    firebaseUser: { email: "admin@airku.test" },
    userRole: { role: "admin", email: "admin@airku.test" },
    showConfirm: h.showConfirm,
    members,
    membersLoaded: true,
    ...override,
  };
}

/** Render, tunggu daftar tampil, lalu buka kartu pelanggan (klik kepala kartunya). */
async function bukaKartu(nama: string) {
  render(<TunggakanView />);
  const kepala = await screen.findByRole("button", { name: new RegExp(nama) });
  fireEvent.click(kepala);
}

const tombolSemua = () => screen.queryByRole("button", { name: /Tandai Semua Lunas/ });

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 8, 29, 10, 0, 0)); // 29 Sep 2026 → September ikut lewat-batas
  aturStore();
  // m1: dokumen Jun & Jul (belum bayar) → Agu & Sep tanpa dokumen · m2: dokumen Jul saja → Agu & Sep tanpa dokumen
  mockEntrySet.mockResolvedValue(new Set(["m1-2026-6", "m1-2026-7", "m2-2026-7"]));
  mockBelum.mockResolvedValue([dok("m1", "Budi Santoso", 6, 30000), dok("m1", "Budi Santoso", 7, 40000), dok("m2", "Siti Aminah", 7, 25000)] as never);
  mockUpdate.mockResolvedValue(undefined);
  mockLog.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.useRealTimers();
});

// ─── Tombol "Tandai Semua Lunas" ─────────────────────────────────────────────

describe("TunggakanView — Tandai Semua Lunas (T5b)", () => {
  it("tombol tampil dengan nominal dokumen nyata (Rp 70.000), dan showConfirm dipanggil TEPAT SEKALI dengan pesan rinci", async () => {
    await bukaKartu("Budi Santoso");
    const tombol = await screen.findByRole("button", { name: /Tandai Semua Lunas \(Rp 70\.000\)/ });

    fireEvent.click(tombol);

    expect(h.showConfirm).toHaveBeenCalledTimes(1);
    const [judul, pesan, onConfirm] = h.showConfirm.mock.calls[0];
    expect(judul).toBe("Tandai Lunas Semua Tagihan");
    expect(pesan).toBe(PESAN_BUDI);
    expect(typeof onConfirm).toBe("function");
    // Belum ada eksekusi sebelum pengguna mengonfirmasi.
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("setelah konfirmasi: 2 pembaruan berurutan (Juni → Juli) + 2 log LUNAS_TUNGGAKAN + toast sukses + daftar disegarkan", async () => {
    await bukaKartu("Budi Santoso");
    fireEvent.click(await screen.findByRole("button", { name: /Tandai Semua Lunas/ }));
    const onConfirm = h.showConfirm.mock.calls[0][2] as () => Promise<void>;
    const pemanggilanAwal = mockBelum.mock.calls.length;

    await act(async () => { await onConfirm(); });

    expect(mockUpdate.mock.calls).toEqual([["t-m1-6", "lunas"], ["t-m1-7", "lunas"]]);
    expect(mockLog.mock.calls.map((c) => c[0])).toEqual(["LUNAS_TUNGGAKAN", "LUNAS_TUNGGAKAN"]);
    expect(mockLog.mock.calls[0]).toEqual([
      "LUNAS_TUNGGAKAN",
      "Budi Santoso — Juni 2026 (TAG-202606-m1)",
      "admin@airku.test",
      "admin",
    ]);
    expect(toast.success).toHaveBeenCalledWith("2 tagihan ditandai lunas.");
    await waitFor(() => expect(mockBelum.mock.calls.length).toBeGreaterThan(pemanggilanAwal));
  });

  it("tombol dinonaktifkan selama proses berjalan, aktif lagi setelah selesai", async () => {
    let selesaikan: () => void = () => {};
    mockUpdate.mockImplementationOnce(() => new Promise<void>((res) => { selesaikan = res; }));

    await bukaKartu("Budi Santoso");
    fireEvent.click(await screen.findByRole("button", { name: /Tandai Semua Lunas/ }));
    const onConfirm = h.showConfirm.mock.calls[0][2] as () => Promise<void>;

    let proses: Promise<void> = Promise.resolve();
    act(() => { proses = onConfirm(); });

    await waitFor(() => expect(tombolSemua()).toBeDisabled());
    // tekan ganda saat proses → tidak membuka dialog kedua
    fireEvent.click(tombolSemua()!);
    expect(h.showConfirm).toHaveBeenCalledTimes(1);

    await act(async () => { selesaikan(); await proses; });
    await waitFor(() => expect(tombolSemua()).not.toBeDisabled());
  });

  it("gagal di tagihan ke-2 → berhenti, toast galat memuat bulan & jumlah yang sudah lunas, daftar tetap disegarkan", async () => {
    mockUpdate.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("jaringan putus"));
    await bukaKartu("Budi Santoso");
    fireEvent.click(await screen.findByRole("button", { name: /Tandai Semua Lunas/ }));
    const onConfirm = h.showConfirm.mock.calls[0][2] as () => Promise<void>;
    const pemanggilanAwal = mockBelum.mock.calls.length;

    await act(async () => { await onConfirm(); });

    expect(toast.error).toHaveBeenCalledWith("Gagal pada Juli 2026. 1 dari 2 tagihan sudah lunas.");
    expect(toast.success).not.toHaveBeenCalled();
    expect(mockLog).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(mockBelum.mock.calls.length).toBeGreaterThan(pemanggilanAwal));
  });

  it("pelanggan dengan hanya 1 dokumen nyata (+ bulan tanpa dokumen) → tombol Semua TIDAK tampil", async () => {
    await bukaKartu("Siti Aminah");
    await screen.findByText("Juli 2026");
    expect(tombolSemua()).not.toBeInTheDocument();
  });

  it("peran viewer → tombol aksi tidak tampil sama sekali", async () => {
    aturStore({ userRole: { role: "viewer", email: "viewer@airku.test" } });
    await bukaKartu("Budi Santoso");
    await screen.findByText("Juni 2026");
    expect(tombolSemua()).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Tandai Lunas$/ })).not.toBeInTheDocument();
  });

  it("aplikasi terkunci → tombol Semua tidak tampil", async () => {
    aturStore({ settings: { globalLock: true, namaOrganisasi: "PAM Uji", abonemen: 5000 } });
    await bukaKartu("Budi Santoso");
    await screen.findByText("Juni 2026");
    expect(tombolSemua()).not.toBeInTheDocument();
  });
});

// ─── Tombol per baris tetap benar ────────────────────────────────────────────

describe("TunggakanView — Tandai Lunas per bulan (T5b)", () => {
  it("klik 'Tandai Lunas' pada satu bulan → showConfirm sekali, judul lama, dialog menyebut bulannya", async () => {
    await bukaKartu("Budi Santoso");
    const tombolBaris = await screen.findAllByRole("button", { name: /^Tandai Lunas$/ });
    fireEvent.click(tombolBaris[0]); // Juni 2026 (terlama)

    expect(h.showConfirm).toHaveBeenCalledTimes(1);
    expect(h.showConfirm.mock.calls[0][0]).toBe("Tandai Lunas Tunggakan");
    expect(h.showConfirm.mock.calls[0][1]).toContain("Juni 2026");
    expect(h.showConfirm.mock.calls[0][1]).toContain("Rp 30.000");
  });

  // v1.8.1 Tahap 5 — T12 (SPEC §17.3, P2): log LUNAS_TUNGGAKAN pada penandaan satu bulan tidak boleh menggagalkan aksi.
  async function lunasiJuni() {
    await bukaKartu("Budi Santoso");
    const tombolBaris = await screen.findAllByRole("button", { name: /^Tandai Lunas$/ });
    fireEvent.click(tombolBaris[0]); // Juni 2026 (terlama)
    await act(async () => { await h.showConfirm.mock.calls[0][2](); });
  }

  it("[T12] log berhasil: sekali LUNAS_TUNGGAKAN dengan teks dan pelaku sama; toast sukses; daftar disegarkan", async () => {
    await lunasiJuni();
    expect(mockUpdate).toHaveBeenCalledWith("t-m1-6", "lunas");
    expect(mockLog).toHaveBeenCalledTimes(1);
    expect(mockLog).toHaveBeenCalledWith("LUNAS_TUNGGAKAN", "Budi Santoso — Juni 2026 (TAG-202606-m1)", "admin@airku.test", "admin");
    expect(toast.success).toHaveBeenCalledWith("Tunggakan ditandai lunas.");
    await waitFor(() => expect(mockBelum.mock.calls.length).toBeGreaterThanOrEqual(2)); // muat awal + penyegaran
  });

  it("[T12] log MENOLAK → status TETAP lunas: toast sukses, tanpa toast galat, daftar tetap disegarkan", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockLog.mockRejectedValue(new Error("log gagal"));
    await lunasiJuni();
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith("Tunggakan ditandai lunas.");
    expect(toast.error).not.toHaveBeenCalled();
    await waitFor(() => expect(mockBelum.mock.calls.length).toBeGreaterThanOrEqual(2));
    spy.mockRestore();
  });

  it("[T12] log MENGGANTUNG → tidak menunggu: toast sukses dan penyegaran tetap terjadi", async () => {
    mockLog.mockImplementation(() => new Promise(() => {}));
    await lunasiJuni();
    expect(toast.success).toHaveBeenCalledWith("Tunggakan ditandai lunas.");
    await waitFor(() => expect(mockBelum.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it("klik 'Tandai Lunas' pada bulan TANPA dokumen → toast galat, tanpa dialog (perilaku lama tidak berubah)", async () => {
    await bukaKartu("Budi Santoso");
    const tombolBaris = await screen.findAllByRole("button", { name: /^Tandai Lunas$/ });
    fireEvent.click(tombolBaris[2]); // Agustus 2026 (tanpa dokumen)

    expect(h.showConfirm).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith("Pelanggan ini belum di-entry. Gunakan menu Entry untuk mencatat pembayaran.");
  });
});

// ─── Tampilan: nominal pasti + penanda + pil matriks ─────────────────────────

describe("TunggakanView — nominal pasti, penanda, dan pil matriks (T5b)", () => {
  it("kepala kartu campuran: nominal dokumen nyata + 'belum termasuk N bulan Perlu Dientry'", async () => {
    render(<TunggakanView />);
    await screen.findByRole("button", { name: /Budi Santoso/ });
    const kepalaBudi = screen.getByRole("button", { name: /Budi Santoso/ });
    expect(kepalaBudi).toHaveTextContent("Rp 70.000");
    expect(kepalaBudi).toHaveTextContent("4 bln tunggak");
    expect(kepalaBudi).toHaveTextContent("belum termasuk 2 bulan Perlu Dientry");
    expect(kepalaBudi).not.toHaveTextContent("Belum Dientry");
  });

  it("baris bulan: dokumen → pil Menunggak; tanpa dokumen → Rp 0 + Menunggak + penanda 'Perlu Dientry'", async () => {
    await bukaKartu("Budi Santoso");
    await screen.findByText("Agustus 2026");
    // 4 baris bulan (Jun, Jul, Agu, Sep) → 4 pil Menunggak; 2 penanda Perlu Dientry di dalam baris
    expect(screen.getAllByText("Menunggak").length).toBeGreaterThanOrEqual(4);
    const barisAgustus = screen.getByText("Agustus 2026").closest(".tg-row") as HTMLElement;
    expect(barisAgustus).toHaveTextContent("Rp 0");
    expect(barisAgustus).toHaveTextContent("Menunggak");
    expect(barisAgustus).toHaveTextContent("Perlu Dientry");
    expect(barisAgustus).not.toHaveTextContent("Entry:"); // tidak ada tanggal entry untuk bulan tanpa dokumen
    const barisJuni = screen.getByText("Juni 2026").closest(".tg-row") as HTMLElement;
    expect(barisJuni).toHaveTextContent("Rp 30.000");
    expect(barisJuni).toHaveTextContent("Menunggak");
    expect(barisJuni).not.toHaveTextContent("Perlu Dientry");
  });

  it("ringkasan atas menyebut bulan Perlu Dientry yang belum masuk Total Nominal", async () => {
    render(<TunggakanView />);
    await screen.findByRole("button", { name: /Budi Santoso/ });
    // m1: Agu+Sep, m2: Agu+Sep → 4 bulan tanpa dokumen; Total Nominal = 30.000 + 40.000 + 25.000
    expect(screen.getByText("Belum termasuk 4 bulan Perlu Dientry")).toBeInTheDocument();
    expect(screen.getAllByText("Rp 95.000").length).toBeGreaterThan(0);
  });
});
