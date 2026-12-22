// src/lib/__tests__/importBackup.test.ts
// v1.8.1 Tahap 5 — T11 (SPEC §17.2, P1): importBackup tangguh. Firestore di-mock; yang dibuktikan:
// (1) berkas LENGKAP = perilaku lama (jumlah batch, penulisan menurut ID, konversi tanggal, settings lewat updateDoc);
// (2) koleksi opsional yang hilang dianggap kosong — tidak ada TypeError;
// (3) berkas berbentuk salah DITOLAK sebelum penulisan pertama (0 writeBatch/commit/updateDoc/setDoc);
// (4) settings: ada → updateDoc; kosong → dilewati; not-found → setDoc; galat lain → dilempar.

import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  batches: [] as { sets: [unknown, unknown][]; set: ReturnType<typeof vi.fn>; commit: ReturnType<typeof vi.fn> }[],
  writeBatch: vi.fn(),
  updateDoc: vi.fn(),
  setDoc: vi.fn(),
  doc: vi.fn(),
  collection: vi.fn(),
  fromDate: vi.fn(),
  getDocs: vi.fn(),
}));

vi.mock("@/lib/firebase", () => ({ db: { __db: true } }));
vi.mock("firebase/firestore", () => ({
  collection: h.collection,
  doc: h.doc,
  writeBatch: h.writeBatch,
  updateDoc: h.updateDoc,
  setDoc: h.setDoc,
  Timestamp: { fromDate: h.fromDate },
  query: vi.fn(), where: vi.fn(), orderBy: vi.fn(), onSnapshot: vi.fn(), addDoc: vi.fn(), deleteDoc: vi.fn(),
  getDocs: h.getDocs, getDoc: vi.fn(), limit: vi.fn(), serverTimestamp: vi.fn(),
}));

import { importBackup } from "../db";

beforeEach(() => {
  vi.resetAllMocks();
  h.batches.length = 0;
  h.writeBatch.mockImplementation(() => {
    const b = {
      sets: [] as [unknown, unknown][],
      set: vi.fn(),
      commit: vi.fn().mockResolvedValue(undefined),
    };
    b.set.mockImplementation((ref: unknown, val: unknown) => { b.sets.push([ref, val]); });
    h.batches.push(b);
    return b;
  });
  h.collection.mockImplementation((_db: unknown, name: string) => ({ __col: name }));
  h.doc.mockImplementation((a: unknown, b?: string, c?: string) =>
    b === undefined ? { path: `${(a as { __col: string }).__col}/(otomatis)` } : { path: `${b}/${c}` });
  h.fromDate.mockImplementation((d: Date) => ({ __ts: d.toISOString() }));
  h.updateDoc.mockResolvedValue(undefined);
  h.setDoc.mockResolvedValue(undefined);
});

type Berkas = Record<string, unknown>;
const lengkap = (): Berkas => ({
  version: "1.8.0",
  exportedAt: "2026-10-20T00:00:00.000Z",
  members: [{ id: "m1", nama: "A", createdAt: "2026-01-01T00:00:00.000Z" }, { id: "m2", nama: "B" }],
  tagihan: [{ id: "t1", total: 1000, tanggalBayar: "2026-09-02T00:00:00.000Z" }],
  operasional: [{ id: "o1", label: "Listrik" }],
  activityLog: [{ id: "l1", ts: "2026-09-02T00:00:00.000Z" }],
  hargaHistory: [{ id: "h1", tanggal: "2026-01-01T00:00:00.000Z" }],
  settings: { abonemen: 5000 },
});
const jalankan = (d: unknown) => importBackup(d as never);
const semuaSet = () => h.batches.flatMap((b) => b.sets);
const tanpaPenulisan = () => {
  expect(h.writeBatch).not.toHaveBeenCalled();
  expect(h.updateDoc).not.toHaveBeenCalled();
  expect(h.setDoc).not.toHaveBeenCalled();
};
const galatKode = async (d: unknown) => {
  try { await jalankan(d); } catch (e) { return e as Error & { code?: string }; }
  return undefined;
};

describe("importBackup — berkas lengkap = perilaku lama", () => {
  it("satu batch per koleksi berisi; set menurut ID; ID tidak ikut dokumen; tanggal diubah; settings lewat updateDoc", async () => {
    await jalankan(lengkap());
    expect(h.batches).toHaveLength(5);
    h.batches.forEach((b) => expect(b.commit).toHaveBeenCalledTimes(1));
    expect(semuaSet().map(([ref]) => (ref as { path: string }).path)).toEqual([
      "members/m1", "members/m2", "tagihan/t1", "operasional/o1", "activityLog/l1", "hargaHistory/h1",
    ]);
    const nilai = Object.fromEntries(semuaSet().map(([ref, v]) => [(ref as { path: string }).path, v as Berkas]));
    expect(nilai["members/m1"]).toEqual({ nama: "A", createdAt: { __ts: "2026-01-01T00:00:00.000Z" } });
    expect(nilai["members/m2"]).toEqual({ nama: "B" });
    expect(nilai["tagihan/t1"]).toEqual({ total: 1000, tanggalBayar: { __ts: "2026-09-02T00:00:00.000Z" }, dipulihkan: true });
    expect(nilai["activityLog/l1"]).toEqual({ ts: { __ts: "2026-09-02T00:00:00.000Z" }, dipulihkan: true });
    expect(h.updateDoc).toHaveBeenCalledTimes(1);
    expect(h.updateDoc).toHaveBeenCalledWith({ path: "settings/main" }, { abonemen: 5000 });
    expect(h.setDoc).not.toHaveBeenCalled();
  });

  it("koleksi > 450 dokumen dipecah per 450 (451 → dua batch: 450 + 1)", async () => {
    const b = lengkap();
    b.members = Array.from({ length: 451 }, (_, i) => ({ id: `m${i}`, nama: `P${i}` }));
    await jalankan(b);
    expect(h.batches.map((x) => x.sets.length)).toEqual([450, 1, 1, 1, 1, 1]);
    h.batches.forEach((x) => expect(x.commit).toHaveBeenCalledTimes(1));
  });

  it("dokumen tanpa ID (atau ID kosong) → ID otomatis dari koleksi", async () => {
    const b = lengkap();
    b.members = [{ nama: "tanpa id" }, { id: "", nama: "id kosong" }];
    await jalankan(b);
    expect(semuaSet().slice(0, 2).map(([ref]) => (ref as { path: string }).path)).toEqual(["members/(otomatis)", "members/(otomatis)"]);
  });

  it("tanggal yang tak bisa diubah ke Timestamp → nilai asli dipertahankan, tidak melempar (perilaku lama)", async () => {
    h.fromDate.mockImplementationOnce(() => { throw new Error("Timestamp tidak sah"); });
    const b = lengkap();
    b.members = [{ id: "m1", createdAt: "bukan-tanggal" }];
    await jalankan(b);
    expect(semuaSet()[0][1]).toEqual({ createdAt: "bukan-tanggal" });
  });
});

describe("importBackup — koleksi opsional yang hilang dianggap kosong", () => {
  it("tanpa operasional, activityLog, hargaHistory → tidak melempar; members dan tagihan tertulis; settings dipulihkan", async () => {
    const b = lengkap();
    delete b.operasional; delete b.activityLog; delete b.hargaHistory;
    await expect(jalankan(b)).resolves.toEqual({ tagihanDilewati: 0 });
    expect(h.batches).toHaveLength(2);
    expect(semuaSet().map(([ref]) => (ref as { path: string }).path)).toEqual(["members/m1", "members/m2", "tagihan/t1"]);
    expect(h.updateDoc).toHaveBeenCalledTimes(1);
  });

  it("nilai null untuk koleksi opsional = kosong (sama dengan tidak ada)", async () => {
    const b = lengkap();
    b.operasional = null; b.activityLog = null; b.hargaHistory = null;
    await expect(jalankan(b)).resolves.toEqual({ tagihanDilewati: 0 });
    expect(h.batches).toHaveLength(2);
  });

  it("koleksi opsional berupa array kosong → tidak ada batch untuknya", async () => {
    const b = lengkap();
    b.operasional = []; b.activityLog = []; b.hargaHistory = [];
    await jalankan(b);
    expect(h.batches).toHaveLength(2);
  });
});

describe("importBackup — berkas berbentuk salah ditolak SEBELUM penulisan apa pun", () => {
  const ubah = (f: (b: Berkas) => void): Berkas => { const b = lengkap(); f(b); return b; };
  const KASUS: [string, () => unknown][] = [
    ["members hilang", () => ubah((b) => { delete b.members; })],
    ["members null", () => ubah((b) => { b.members = null; })],
    ["tagihan hilang", () => ubah((b) => { delete b.tagihan; })],
    ["members berupa string", () => ubah((b) => { b.members = "bukan daftar"; })],
    ["tagihan berupa objek", () => ubah((b) => { b.tagihan = { t1: {} }; })],
    ["operasional berupa angka", () => ubah((b) => { b.operasional = 5; })],
    ["activityLog berupa string JSON", () => ubah((b) => { b.activityLog = "[]"; })],
    ["hargaHistory berupa objek", () => ubah((b) => { b.hargaHistory = {}; })],
    ["entri members null", () => ubah((b) => { b.members = [{ id: "m1" }, null]; })],
    ["entri tagihan berupa angka", () => ubah((b) => { b.tagihan = [7]; })],
    ["entri operasional berupa array", () => ubah((b) => { b.operasional = [["x"]]; })],
    // koleksi TERAKHIR salah, koleksi sebelumnya sah → tetap 0 penulisan (bukan impor sebagian)
    ["entri hargaHistory berupa string (koleksi terakhir)", () => ubah((b) => { b.hargaHistory = ["x"]; })],
    ["ID berupa angka", () => ubah((b) => { b.members = [{ id: 123 }]; })],
    ["ID memuat garis miring", () => ubah((b) => { b.tagihan = [{ id: "a/b" }]; })],
    ["ID titik", () => ubah((b) => { b.members = [{ id: "." }]; })],
    ["ID dua titik", () => ubah((b) => { b.members = [{ id: ".." }]; })],
    ["ID dicadangkan __x__", () => ubah((b) => { b.activityLog = [{ id: "__nama__" }]; })],
    ["settings berupa string", () => ubah((b) => { b.settings = "x"; })],
    ["settings berupa array", () => ubah((b) => { b.settings = [1]; })],
    ["berkas null", () => null],
    ["berkas tidak terdefinisi", () => undefined],
  ];
  it.each(KASUS)("%s → ditolak, kode backup-tidak-valid, 0 penulisan", async (_nama, buat) => {
    const galat = await galatKode(buat());
    expect(galat).toBeDefined();
    expect(galat!.code).toBe("backup-tidak-valid");
    expect(galat).not.toBeInstanceOf(TypeError);
    expect(galat!.message).toMatch(/^Berkas backup tidak valid: /);
    expect(galat!.message).toMatch(/Tidak ada data yang diubah\.$/);
    tanpaPenulisan();
  });

  it("pesan menyebut koleksi dan nomor entri yang salah", async () => {
    const g1 = await galatKode(ubah((b) => { b.tagihan = [{ id: "t1" }, 7]; }));
    expect(g1!.message).toContain("data tagihan nomor 2 bukan data yang benar");
    const g2 = await galatKode(ubah((b) => { delete b.members; }));
    expect(g2!.message).toContain('data pelanggan ("members") tidak ditemukan');
  });
});

describe("importBackup — settings", () => {
  it.each([
    ["tidak ada", (b: Berkas) => { delete b.settings; }],
    ["null", (b: Berkas) => { b.settings = null; }],
    ["objek kosong", (b: Berkas) => { b.settings = {}; }],
  ])("settings %s → dilewati (tanpa updateDoc dan setDoc)", async (_n, f) => {
    const b = lengkap(); f(b);
    await jalankan(b);
    expect(h.updateDoc).not.toHaveBeenCalled();
    expect(h.setDoc).not.toHaveBeenCalled();
    expect(h.batches).toHaveLength(5); // koleksi tetap dipulihkan
  });

  it("updateDoc menolak not-found (settings/main belum ada) → setDoc(ref, settings)", async () => {
    h.updateDoc.mockRejectedValueOnce(Object.assign(new Error("tidak ada"), { code: "not-found" }));
    await jalankan(lengkap());
    expect(h.updateDoc).toHaveBeenCalledTimes(1);
    expect(h.setDoc).toHaveBeenCalledTimes(1);
    expect(h.setDoc).toHaveBeenCalledWith({ path: "settings/main" }, { abonemen: 5000 });
  });

  it("updateDoc menolak galat lain (permission-denied) → dilempar; setDoc TIDAK dipanggil", async () => {
    h.updateDoc.mockRejectedValueOnce(Object.assign(new Error("ditolak"), { code: "permission-denied" }));
    await expect(jalankan(lengkap())).rejects.toMatchObject({ code: "permission-denied" });
    expect(h.setDoc).not.toHaveBeenCalled();
  });

  it("setDoc cadangan ikut menolak → galatnya dilempar", async () => {
    h.updateDoc.mockRejectedValueOnce(Object.assign(new Error("tidak ada"), { code: "not-found" }));
    h.setDoc.mockRejectedValueOnce(new Error("setDoc gagal"));
    await expect(jalankan(lengkap())).rejects.toThrow("setDoc gagal");
  });
});

describe("importBackup — gagal di tengah jalan (jaringan)", () => {
  it("commit ke-2 menolak → galat asli dilempar (bukan backup-tidak-valid); mengulang impor menghasilkan penulisan yang sama (menimpa menurut ID)", async () => {
    let n = 0;
    h.writeBatch.mockImplementation(() => {
      const b = { sets: [] as [unknown, unknown][], set: vi.fn(), commit: vi.fn() };
      b.set.mockImplementation((ref: unknown, val: unknown) => { b.sets.push([ref, val]); });
      n++;
      b.commit.mockImplementation(() => (n === 2 ? Promise.reject(new Error("jaringan putus")) : Promise.resolve()));
      h.batches.push(b);
      return b;
    });
    const galat = await galatKode(lengkap());
    expect(galat?.message).toBe("jaringan putus");
    expect(galat?.code).toBeUndefined();
    expect(h.batches).toHaveLength(2); // berhenti di batch gagal; koleksi berikutnya tidak disentuh
    const jalur1 = h.batches[0].sets.map(([r]) => (r as { path: string }).path);

    // ulang (jaringan pulih): seluruh berkas tertulis; koleksi pertama ditulis ulang dengan ID yang sama → menimpa
    h.batches.length = 0; n = 100;
    await jalankan(lengkap());
    expect(h.batches).toHaveLength(5);
    expect(h.batches[0].sets.map(([r]) => (r as { path: string }).path)).toEqual(jalur1);
  });
});

// ── v1.8.2 ────────────────────────────────────────────────────────────────────────────────────────────────────
describe("importBackup v1.8.2 — tanggal pelanggan dikembalikan jadi Timestamp", () => {
  it("tanggalTerdaftar, tanggalPendaftaranPertama, tanggalNonaktif (teks ISO hasil ekspor) → Timestamp", async () => {
    const b = lengkap();
    b.members = [{
      id: "m1", nama: "A",
      tanggalTerdaftar: "2026-05-12T00:00:00.000Z",
      tanggalPendaftaranPertama: "2026-01-03T00:00:00.000Z",
      tanggalNonaktif: "2026-08-31T00:00:00.000Z",
    }];
    await jalankan(b);
    expect(semuaSet()[0][1]).toEqual({
      nama: "A",
      tanggalTerdaftar: { __ts: "2026-05-12T00:00:00.000Z" },
      tanggalPendaftaranPertama: { __ts: "2026-01-03T00:00:00.000Z" },
      tanggalNonaktif: { __ts: "2026-08-31T00:00:00.000Z" },
    });
  });

  it("nilai null untuk tanggalNonaktif tetap null (pelanggan aktif kembali); teks bukan tanggal dipertahankan", async () => {
    const b = lengkap();
    b.members = [{ id: "m1", tanggalNonaktif: null, tanggalTerdaftar: "bukan-tanggal" }];
    await jalankan(b);
    expect(semuaSet()[0][1]).toEqual({ tanggalNonaktif: null, tanggalTerdaftar: "bukan-tanggal" });
  });
});

describe("importBackup v1.8.2 — log aktivitas yang sudah ada dilewati (firestore.rules melarang update log)", () => {
  const bergaris = (...ids: string[]) => ({ docs: ids.map((id) => ({ id })) });

  it("log berID sama dengan yang sudah ada tidak ditulis ulang; log baru tetap ditulis; koleksi lain tidak terpengaruh", async () => {
    const b = lengkap();
    b.activityLog = [{ id: "l1", ts: "2026-09-02T00:00:00.000Z" }, { id: "l2", ts: "2026-09-03T00:00:00.000Z" }];
    h.getDocs.mockResolvedValue(bergaris("l1"));
    await jalankan(b);
    const jalur = semuaSet().map(([r]) => (r as { path: string }).path);
    expect(jalur).toContain("activityLog/l2");
    expect(jalur).not.toContain("activityLog/l1");
    expect(jalur).toEqual(expect.arrayContaining(["members/m1", "tagihan/t1", "operasional/o1", "hargaHistory/h1"]));
    expect(h.updateDoc).toHaveBeenCalledTimes(1);
  });

  it("semua log sudah ada → batch log tidak berisi penulisan, impor tetap selesai sampai settings", async () => {
    h.getDocs.mockResolvedValue(bergaris("l1"));
    await jalankan(lengkap());
    expect(semuaSet().map(([r]) => (r as { path: string }).path)).not.toContain("activityLog/l1");
    expect(h.updateDoc).toHaveBeenCalledTimes(1);
  });

  it("gagal membaca log yang ada → semua log ditulis seperti semula (tidak melempar karena pembacaan)", async () => {
    h.getDocs.mockRejectedValue(new Error("permission-denied"));
    await jalankan(lengkap());
    expect(semuaSet().map(([r]) => (r as { path: string }).path)).toContain("activityLog/l1");
  });

  it("tanpa log di berkas → koleksi activityLog tidak dibaca", async () => {
    const b = lengkap(); b.activityLog = [];
    await jalankan(b);
    expect(h.getDocs).not.toHaveBeenCalledWith({ __col: "activityLog" });
  });
});

describe("importBackup — tagihan ganda atau tidak sah tidak dipulihkan", () => {
  const tagihan = (id: string, memberId: string, total = 1000) => ({ id, memberId, bulan: 9, tahun: 2026, total });

  it("pelanggan+bulan yang sudah ada dengan ID lain dilewati; ID yang sama tetap ditimpa; total negatif dilewati", async () => {
    h.getDocs.mockResolvedValue({ docs: [{ id: "m1_2026_9", data: () => tagihan("m1_2026_9", "m1") }] });
    const b = lengkap();
    b.activityLog = [];
    b.tagihan = [
      tagihan("acak", "m1"), // ganda dengan yang di database
      tagihan("m1_2026_9", "m1"), // dokumen yang sama → ditimpa
      tagihan("x1", "m2"),
      tagihan("x2", "m2"), // ganda di dalam berkas
      tagihan("x3", "m3", -5), // negatif
    ];
    await expect(jalankan(b)).resolves.toEqual({ tagihanDilewati: 3 });
    const tertulis = semuaSet().map(([r]) => (r as { path: string }).path).filter((p) => p.startsWith("tagihan/"));
    expect(tertulis).toEqual(["tagihan/m1_2026_9", "tagihan/x1"]);
  });

  it("status kunci di berkas tidak ikut dipulihkan", async () => {
    const b = lengkap();
    b.settings = { abonemen: 5000, globalLock: true };
    await jalankan(b);
    expect(h.updateDoc).toHaveBeenCalledWith({ path: "settings/main" }, { abonemen: 5000 });
  });
});
