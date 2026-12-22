import { describe, it, expect } from "vitest";
import { groupLogsByDay } from "../LogItem";
import type { ActivityLog } from "@/types";

const mk = (id: string, ts: Date | null): ActivityLog => ({
  id, action: "logout", detail: `d-${id}`, ts, user: "a@x.id", role: "admin",
});

describe("groupLogsByDay", () => {
  const now = new Date(2026, 9, 11, 10, 0); // 11 Okt 2026, waktu lokal

  it("memberi label Hari ini / Kemarin / tanggal panjang, urutan masukan dipertahankan", () => {
    const g = groupLogsByDay([
      mk("1", new Date(2026, 9, 11, 9, 5)),
      mk("2", new Date(2026, 9, 11, 8, 0)),
      mk("3", new Date(2026, 9, 10, 23, 59)),
      mk("4", new Date(2026, 9, 3, 7, 0)),
    ], now);
    expect(g.map((x) => x.label)).toEqual(["Hari ini", "Kemarin", "3 Oktober 2026"]);
    expect(g[0].items.map((i) => i.log.id)).toEqual(["1", "2"]);
  });

  it("indeks asli (urutan di daftar tersaring) ikut terbawa", () => {
    const g = groupLogsByDay([mk("a", new Date(2026, 9, 11, 9, 0)), mk("b", new Date(2026, 9, 10, 9, 0))], now);
    expect(g[1].items[0].index).toBe(1);
  });

  it("Kemarin tetap benar saat pergantian bulan", () => {
    const g = groupLogsByDay([mk("x", new Date(2026, 8, 30, 12, 0))], new Date(2026, 9, 1, 8, 0));
    expect(g[0].label).toBe("Kemarin");
  });

  it("log tanpa timestamp masuk grup 'Tanpa tanggal', daftar kosong → tanpa grup", () => {
    const g = groupLogsByDay([mk("n", null)], now);
    expect(g).toHaveLength(1);
    expect(g[0].label).toBe("Tanpa tanggal");
    expect(groupLogsByDay([], now)).toEqual([]);
  });
});
