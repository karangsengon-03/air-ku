// src/components/features/tunggakan/__tests__/BatasMasaDepan.test.tsx
// v1.8.1 Tahap 5 — T2-7(c) (SPEC §17.7): VERIFIKASI BACA-SAJA atas dugaan Tahap 2 — bila batas "Tunggakan s/d [bulan]" dipilih ke
// MASA DEPAN, loop pembuat baris turunan hanya menjaga bulan batas itu sendiri, sehingga bulan yang BELUM lewat batas
// (bulan berjalan dan bulan-bulan sebelum batas) ikut masuk daftar Tunggakan sebagai "Menunggak".
//
// Uji ini mendokumentasikan perilaku SEKARANG (kode TIDAK diubah; perbaikan menunggu keputusan pemilik: KEPUTUSAN T2-7 c=perbaiki).
// Bila kelak diperbaiki, uji "dugaan terverifikasi" memang harus diubah (kebalikannya: hanya Agustus yang masuk).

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

describe("T2-7(c) — batas Tunggakan dipilih ke masa depan (baca-saja)", () => {
  it("kontrol: batas = bulan berjalan (September), hari ini 10 Sep → hanya Agustus (lampau); akumulasi 1 bulan", async () => {
    const r = await bacaDaftar(9);
    expect(r.baris).toEqual(["Agustus"]);
    expect(r.akumulasi).toBe("1");
  });

  it("DUGAAN TERVERIFIKASI: batas = November (masa depan) → September dan Oktober IKUT masuk dan terhitung (akumulasi 3 bulan) padahal berpil 'Belum Periode'", async () => {
    // Seharusnya (aturan getFasePeriodeTagihan/isMenunggak): hanya Agustus. Kenyataan sekarang: Agustus + September + Oktober.
    const r = await bacaDaftar(11);
    expect(r.baris).toEqual(["Agustus", "September", "Oktober"]);
    expect(r.baris).not.toContain("November"); // bulan batas sendiri memang dijaga oleh isMenunggak
    expect(r.akumulasi).toBe("3");            // dihitung sebagai tunggakan...
    expect(r.pilBelumPeriode).toBe(2);        // ...tetapi pil barisnya "Belum Periode": daftar bertentangan dengan dirinya sendiri
  });

  it("DUGAAN TERVERIFIKASI: batas = Oktober → September (bulan berjalan, belum lewat batas) ikut masuk; akumulasi 2 bulan", async () => {
    const r = await bacaDaftar(10);
    expect(r.baris).toEqual(["Agustus", "September"]);
    expect(r.akumulasi).toBe("2");
  });
});
