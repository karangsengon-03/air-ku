// src/components/features/log/__tests__/TanggalLokal.test.ts
// v1.8.0 Tahap 3 — T7: tanggal LOKAL (WIB) untuk filter tanggal dan pengelompokan Log, SPEC §7.3.
// Sandbox berzona UTC, jadi zona waktu DIPAKSA ke Asia/Jakarta sebelum ada Date yang dipakai.
process.env.TZ = "Asia/Jakarta";

import { describe, it, expect } from "vitest";
import { Timestamp } from "firebase/firestore";
import { formatTanggalLokal, getDateString, groupLogsByDay } from "../LogItem";
import type { ActivityLog } from "@/types";

const mk = (id: string, iso: string): ActivityLog => ({
  id, action: "logout", detail: `d-${id}`, ts: new Date(iso), user: "a@x.id", role: "admin",
});

describe("T7 · zona waktu uji benar-benar WIB", () => {
  it("offset zona waktu = UTC+7 (jika ini gagal, uji lain di berkas ini tidak bermakna)", () => {
    expect(new Date(2026, 8, 29, 12, 0).getTimezoneOffset()).toBe(-420);
  });
});

describe("T7 · getDateString memakai tanggal lokal", () => {
  it("2026-09-28T18:30:00Z (01.30 WIB) → 2026-09-29", () => {
    expect(getDateString(new Date("2026-09-28T18:30:00Z"))).toBe("2026-09-29");
  });

  it("2026-09-28T16:59:59Z (23.59.59 WIB) → 2026-09-28", () => {
    expect(getDateString(new Date("2026-09-28T16:59:59Z"))).toBe("2026-09-28");
  });

  it("batas tepat tengah malam WIB: 17:00:00Z → hari berikutnya", () => {
    expect(getDateString(new Date("2026-09-28T17:00:00Z"))).toBe("2026-09-29");
    expect(getDateString(new Date("2026-09-28T16:59:59.999Z"))).toBe("2026-09-28");
  });

  it("bentuk Timestamp Firestore dan {seconds} memberi hasil yang sama dengan Date", () => {
    const d = new Date("2026-09-28T18:30:00Z");
    expect(getDateString(Timestamp.fromDate(d))).toBe("2026-09-29");
    expect(getDateString({ seconds: Math.floor(d.getTime() / 1000) } as never)).toBe("2026-09-29");
  });

  it("pergantian bulan dan tahun tetap benar (angka berawalan nol)", () => {
    expect(getDateString(new Date("2026-09-30T17:30:00Z"))).toBe("2026-10-01");
    expect(getDateString(new Date("2026-12-31T17:00:00Z"))).toBe("2027-01-01");
    expect(getDateString(new Date("2026-03-05T03:00:00Z"))).toBe("2026-03-05");
  });

  it("tanpa timestamp atau tanggal tidak valid → string kosong (perilaku lama dipertahankan)", () => {
    expect(getDateString(null)).toBe("");
    expect(getDateString(new Date("bukan-tanggal"))).toBe("");
  });

  it("formatTanggalLokal memakai komponen lokal, berawalan nol", () => {
    expect(formatTanggalLokal(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("T7 · pengelompokan Hari ini / Kemarin di sekitar tengah malam WIB", () => {
  // "Sekarang" = 29 Sep 2026 00.30 WIB (= 28 Sep 17:30 UTC). Di UTC masih tanggal 28 — sumber bug lama.
  const sekarang = new Date("2026-09-28T17:30:00Z");

  it("00.10 WIB masuk 'Hari ini'; 23.59.59 WIB hari sebelumnya masuk 'Kemarin'", () => {
    const g = groupLogsByDay([
      mk("a", "2026-09-28T17:10:00Z"), // 00.10 WIB 29 Sep
      mk("b", "2026-09-28T16:59:59Z"), // 23.59.59 WIB 28 Sep
      mk("c", "2026-09-27T20:00:00Z"), // 03.00 WIB 28 Sep
    ], sekarang);
    expect(g.map((x) => x.label)).toEqual(["Hari ini", "Kemarin"]);
    expect(g[0].items.map((i) => i.log.id)).toEqual(["a"]);
    expect(g[1].items.map((i) => i.log.id)).toEqual(["b", "c"]);
  });

  it("kunci grup = getDateString (satu definisi untuk pengelompokan DAN filter tanggal)", () => {
    const logs = [mk("a", "2026-09-28T17:10:00Z"), mk("b", "2026-09-28T16:59:59Z")];
    const g = groupLogsByDay(logs, sekarang);
    for (const grup of g) {
      for (const { log } of grup.items) expect(getDateString(log.ts)).toBe(grup.key);
    }
  });

  it("filter tanggal 2026-09-29 memuat entri 00.30 WIB dan tidak memuat 23.59 WIB hari sebelumnya", () => {
    const logs = [mk("tengah-malam", "2026-09-28T17:30:00Z"), mk("sebelum", "2026-09-28T16:59:59Z")];
    const hasil = (tgl: string) => logs.filter((l) => getDateString(l.ts) === tgl).map((l) => l.id);
    expect(hasil("2026-09-29")).toEqual(["tengah-malam"]);
    expect(hasil("2026-09-28")).toEqual(["sebelum"]);
  });
});
