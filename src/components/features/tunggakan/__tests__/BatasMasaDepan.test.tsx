// src/components/features/tunggakan/__tests__/BatasMasaDepan.test.tsx
// T2-7(c): batas "Tunggakan s/d [bulan]" yang dipilih ke MASA DEPAN tidak boleh memasukkan bulan yang belum lewat
// batas bayar (bulan berjalan sebelum batas, dan bulan-bulan sesudahnya). Dulu ikut masuk; diperbaiki di v1.9.0.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";

const h = vi.hoisted(() => ({ state: {} as Record<string, unknown> }));
vi.mock("@/store/useAppStore", () => ({ useAppStore: () => h.state }));
vi.mock("@/lib/db", () => ({
  getAllTagihanEntrySet: vi.fn(),
  getTagihanBelumBayarSebelumBulanIni: vi.fn(),
  updateTagihanStatus: vi.fn(),
  saveActivityLog: vi.fn(),
}));
vi.mock("@/lib/toast", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("@/lib/export", () => ({ shareTagihan: vi.fn() }));

import { getAllTagihanEntrySet, getTagihanBelumBayarSebelumBulanIni } from "@/lib/db";
import TunggakanView from "../TunggakanView";

const detik = (d: Date) => ({ seconds: Math.floor(d.getTime() / 1000) });
// Pelanggan terdaftar 5 Agustus 2026, TANPA satu pun dokumen tagihan → semua bulannya "belum dientry".
const MEMBER = { id: "m1", nama: "Budi Santoso", nomorSambungan: "001", status: "aktif", dusun: "Paleran", rt: "005", tanggalTerdaftar: detik(new Date(2026, 7, 5)) };

function aturStore(activeBulan: number) {
  h.state = {
    settings: { globalLock: false, namaOrganisasi: "PAM Uji", abonemen: 5000 },
    activeBulan, activeTahun: 2026,
    firebaseUser: { email: "admin@airku.test" }, userRole: { role: "admin", email: "admin@airku.test" },
    showConfirm: vi.fn(), members: [MEMBER], membersLoaded: true,
  };
}

/** Baris bulan pada kartu pelanggan ("Agustus 2026Rp 0…") + ringkasan "Akumulasi Tunggak". Label header "s/d <bulan>" TIDAK dihitung. */
async function bacaDaftar(activeBulan: number) {
  aturStore(activeBulan);
  const { container } = render(<TunggakanView />);
  fireEvent.click(await screen.findByRole("button", { name: /Budi Santoso/ }));
  const teks = (container.textContent ?? "").replace(/\s+/g, " ");
  const baris = ["Agustus", "September", "Oktober", "November", "Desember"].filter((n) => new RegExp(`${n} 2026Rp`).test(teks));
  const akumulasi = /Akumulasi Tunggak: (\d+) bulan/.exec(teks)?.[1];
  const pilBelumPeriode = (teks.match(/(September|Oktober) 2026Rp 0Belum Periode/g) ?? []).length;
  return { baris, akumulasi, pilBelumPeriode };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 8, 10, 10, 0, 0)); // 10 Sep 2026: September BELUM lewat batas (batas = 29 Sep)
  vi.mocked(getAllTagihanEntrySet).mockResolvedValue(new Set());
  vi.mocked(getTagihanBelumBayarSebelumBulanIni).mockResolvedValue([]);
});
afterEach(() => { vi.useRealTimers(); });

describe("T2-7(c) — batas Tunggakan dipilih ke masa depan", () => {
  it("kontrol: batas = bulan berjalan (September), hari ini 10 Sep → hanya Agustus (lampau); akumulasi 1 bulan", async () => {
    const r = await bacaDaftar(9);
    expect(r.baris).toEqual(["Agustus"]);
    expect(r.akumulasi).toBe("1");
  });

  it("batas = November (masa depan) → tetap hanya Agustus; September & Oktober belum lewat batas", async () => {
    const r = await bacaDaftar(11);
    expect(r.baris).toEqual(["Agustus"]);
    expect(r.akumulasi).toBe("1");
    expect(r.pilBelumPeriode).toBe(0);
  });

  it("batas = Oktober → September (bulan berjalan, belum lewat batas) tidak ikut; akumulasi 1 bulan", async () => {
    const r = await bacaDaftar(10);
    expect(r.baris).toEqual(["Agustus"]);
    expect(r.akumulasi).toBe("1");
  });
});
