// src/components/features/auth/__tests__/Keluar.test.ts
// v1.8.1 Tahap 5 — T12a (SPEC §17.3, P2): urutan Keluar yang tidak bisa diblokir oleh log.
// Timer palsu: log menggantung harus melepaskan signOut TEPAT setelah batas waktu, tidak lebih awal.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { BATAS_WAKTU_LOG_KELUAR_MS, tungguLogDenganBatas, jalankanKeluar } from "../keluar";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("tungguLogDenganBatas", () => {
  it("batas bawaan 1500 ms (DEFAULT E3)", () => {
    expect(BATAS_WAKTU_LOG_KELUAR_MS).toBe(1500);
  });

  it("log selesai lebih dulu → 'selesai'; pewaktu dibersihkan (tidak ada yang tertinggal)", async () => {
    await expect(tungguLogDenganBatas(Promise.resolve(true))).resolves.toBe("selesai");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("log menolak → tetap 'selesai' (tidak melempar); pewaktu dibersihkan", async () => {
    await expect(tungguLogDenganBatas(Promise.reject(new Error("log gagal")))).resolves.toBe("selesai");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("log menggantung → 'batas-waktu' TEPAT setelah batas (1499 ms belum, 1500 ms sudah)", async () => {
    const p = tungguLogDenganBatas(new Promise(() => {}));
    let selesai = false;
    void p.then(() => { selesai = true; });
    await vi.advanceTimersByTimeAsync(BATAS_WAKTU_LOG_KELUAR_MS - 1);
    expect(selesai).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expect(p).resolves.toBe("batas-waktu");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("batas khusus dihormati", async () => {
    const p = tungguLogDenganBatas(new Promise(() => {}), 300);
    await vi.advanceTimersByTimeAsync(300);
    await expect(p).resolves.toBe("batas-waktu");
  });
});

describe("jalankanKeluar", () => {
  const siap = () => {
    const urutan: string[] = [];
    return {
      urutan,
      catatLog: vi.fn((): PromiseLike<unknown> | undefined => { urutan.push("log"); return Promise.resolve(true); }),
      signOut: vi.fn(() => { urutan.push("signOut"); return Promise.resolve(); }),
    };
  };

  it("log DULU, lalu signOut — masing-masing tepat sekali", async () => {
    const d = siap();
    await jalankanKeluar(d);
    expect(d.urutan).toEqual(["log", "signOut"]);
    expect(d.catatLog).toHaveBeenCalledTimes(1);
    expect(d.signOut).toHaveBeenCalledTimes(1);
  });

  it("log selesai sebelum batas → signOut TIDAK menunggu batas waktu", async () => {
    const d = siap();
    await jalankanKeluar(d); // selesai tanpa memajukan timer apa pun
    expect(d.signOut).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("log MENOLAK → signOut TETAP dipanggil", async () => {
    const d = siap();
    d.catatLog.mockImplementation(() => Promise.reject(new Error("log gagal")));
    await jalankanKeluar(d);
    expect(d.signOut).toHaveBeenCalledTimes(1);
  });

  it("log MELEMPAR serentak (bukan promise) → signOut TETAP dipanggil", async () => {
    const d = siap();
    d.catatLog.mockImplementation(() => { throw new Error("sinkron"); });
    await jalankanKeluar(d);
    expect(d.signOut).toHaveBeenCalledTimes(1);
  });

  it("log MENGGANTUNG → signOut belum dipanggil di 1499 ms, dipanggil di 1500 ms", async () => {
    const d = siap();
    d.catatLog.mockImplementation(() => new Promise(() => {}));
    const p = jalankanKeluar(d);
    await vi.advanceTimersByTimeAsync(BATAS_WAKTU_LOG_KELUAR_MS - 1);
    expect(d.signOut).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await p;
    expect(d.signOut).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("batas khusus (batasMs) dipakai", async () => {
    const d = siap();
    d.catatLog.mockImplementation(() => new Promise(() => {}));
    const p = jalankanKeluar({ ...d, batasMs: 200 });
    await vi.advanceTimersByTimeAsync(200);
    await p;
    expect(d.signOut).toHaveBeenCalledTimes(1);
  });

  it("tidak ada yang dicatat (catatLog → undefined) → signOut langsung, tanpa pewaktu", async () => {
    const d = siap();
    d.catatLog.mockImplementation(() => undefined);
    await jalankanKeluar(d);
    expect(d.signOut).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("galat signOut sendiri diteruskan ke pemanggil", async () => {
    const d = siap();
    d.signOut.mockImplementation(() => Promise.reject(new Error("signOut gagal")));
    await expect(jalankanKeluar(d)).rejects.toThrow("signOut gagal");
  });
});
