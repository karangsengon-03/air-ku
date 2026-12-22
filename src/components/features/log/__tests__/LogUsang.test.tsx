// src/components/features/log/__tests__/LogUsang.test.tsx
// v1.8.1 Tahap 5 — P4 (SPEC §17.5, DEFAULT E5): entri log LAMA "ubah_mode_tunggakan" (pengaturan sudah dihapus).
// Yang dibuktikan: (a) entri lama tetap tampil BENAR di daftar (label + detail, bukan nama mentah); (b) aksi itu TIDAK lagi
// ditawarkan di dropdown "Jenis Aksi" walau ada di log yang termuat; (c) aksi lain tetap ditawarkan (tak ikut hilang).

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";

const h = vi.hoisted(() => ({ listen: vi.fn(), prune: vi.fn() }));
vi.mock("@/store/useAppStore", () => ({
  useAppStore: () => ({ firebaseUser: { email: "admin@airku.id" }, userRole: { role: "admin", email: "admin@airku.id" } }),
}));
vi.mock("@/lib/db", () => ({ listenActivityLog: h.listen, pruneOldActivityLogs: h.prune }));

import LogView from "../LogView";
import { ACTION_META, getActionMeta, isActionUsang } from "../LogItem";

const sekarang = Math.floor(Date.now() / 1000);
const LOGS = [
  { id: "l1", action: "ubah_mode_tunggakan", detail: "Mode tunggakan: Berdiri Sendiri → Carry-over", ts: { seconds: sekarang - 60 }, user: "admin@airku.id", role: "admin" },
  { id: "l2", action: "ubah_tarif", detail: "Tarif diubah: abonemen=Rp 5.000", ts: { seconds: sekarang - 120 }, user: "admin@airku.id", role: "admin" },
  { id: "l3", action: "logout", detail: "Logout: admin@airku.id", ts: { seconds: sekarang - 180 }, user: "admin@airku.id", role: "admin" },
];

beforeEach(() => {
  vi.clearAllMocks();
  h.prune.mockResolvedValue(undefined);
  h.listen.mockImplementation((cb: (d: unknown[]) => void) => { cb(LOGS); return () => {}; });
});

describe("P4 — ACTION_META: entri usang", () => {
  it("ubah_mode_tunggakan tetap berlabel rapi (entri lama) dan ditandai usang; aksi lain tidak usang", () => {
    expect(getActionMeta("ubah_mode_tunggakan").label).toBe("Ubah Mode Tunggakan");
    expect(isActionUsang("ubah_mode_tunggakan")).toBe(true);
    for (const kode of Object.keys(ACTION_META).filter((k) => k !== "ubah_mode_tunggakan")) expect(isActionUsang(kode)).toBe(false);
    expect(isActionUsang("aksi_tak_dikenal")).toBe(false);
  });
});

describe("P4 — LogView", () => {
  it("entri lama tetap tampil di daftar dengan label dan detail aslinya", () => {
    render(<LogView />);
    expect(screen.getByText("Ubah Mode Tunggakan", { selector: ".log-act, .log-title, *" })).toBeInTheDocument();
    expect(screen.getByText("Mode tunggakan: Berdiri Sendiri → Carry-over")).toBeInTheDocument();
  });

  it("dropdown 'Jenis Aksi' TIDAK menawarkan Ubah Mode Tunggakan, tetapi menawarkan aksi lain yang ada di log", () => {
    render(<LogView />);
    fireEvent.click(screen.getByRole("button", { name: "Tampilkan filter" })); // panel filter tertutup bawaan
    const filter = screen.getByLabelText("Jenis Aksi") as HTMLSelectElement;
    const opsi = within(filter).getAllByRole("option").map((o) => o.textContent);
    expect(opsi).toContain("Semua Jenis");
    expect(opsi).toContain("Ubah Tarif");
    expect(opsi).toContain("Logout");
    expect(opsi).not.toContain("Ubah Mode Tunggakan");
  });
});
