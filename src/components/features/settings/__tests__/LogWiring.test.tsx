// src/components/features/settings/__tests__/LogWiring.test.tsx
// v1.8.0 Tahap 3 — T10b: wiring NYATA lima sumber log (Mode Tunggakan, Dusun/RT, Info Organisasi,
// Export Backup, Import Backup) → saveActivityLog dengan kode aksi + teks yang benar. SPEC §7.2.
// Store, Firestore, toast, dan Firebase di-mock. Yang diuji: log HANYA untuk aksi yang berhasil,
// tanpa isi sensitif, dan kegagalan menulis log TIDAK menggagalkan aksi utama.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import "@testing-library/jest-dom";

const h = vi.hoisted(() => ({
  state: { userRole: { uid: "u1", email: "admin@airku.id", role: "admin", nama: "Admin" } } as Record<string, unknown>,
  updateSettings: vi.fn(),
  saveActivityLog: vi.fn(),
  exportBackup: vi.fn(),
  importBackup: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/store/useAppStore", () => ({ useAppStore: () => h.state }));
vi.mock("@/lib/db", () => ({
  updateSettings: h.updateSettings,
  saveActivityLog: h.saveActivityLog,
  exportBackup: h.exportBackup,
  importBackup: h.importBackup,
  getRoles: vi.fn(),
}));
vi.mock("@/lib/toast", () => ({ toast: h.toast }));
vi.mock("@/lib/firebase", () => ({ auth: {}, db: {} }));
vi.mock("firebase/auth", () => ({ signOut: vi.fn() }));

import InfoOrganisasiSection from "../InfoOrganisasiSection";
import DusunRTSection from "../DusunRTSection";
import { BackupSection } from "../SettingsSections";

const settings = (o: Record<string, unknown> = {}) => ({
  namaOrganisasi: "HIPPAM Karang Sengon", desa: "Karang Sengon", kecamatan: "Klabang",
  dusunList: ["Krajan"], rtPerDusun: { Krajan: ["01", "02"] },
  ...o,
}) as never;

const PELAKU = ["admin@airku.id", "admin"] as const;
const tunggu = (n = 1) => waitFor(() => expect(h.saveActivityLog).toHaveBeenCalledTimes(n));

beforeEach(() => {
  vi.clearAllMocks();
  h.updateSettings.mockResolvedValue(undefined);
  h.saveActivityLog.mockResolvedValue(undefined);
});

// ─── Dusun dan RT ────────────────────────────────────────────────────────────
describe("Dusun dan RT → log ubah_dusun_rt", () => {
  const renderDusun = () => {
    const showConfirm = vi.fn();
    render(<DusunRTSection settings={settings()} showConfirm={showConfirm} />);
    return showConfirm;
  };
  const isiModal = (label: string, nilai: string) => {
    // role=textbox: dialog juga berlabel judul yang sama (aria-labelledby), jadi getByLabelText menemukan dua elemen.
    fireEvent.change(screen.getByRole("textbox", { name: label }), { target: { value: nilai } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
  };
  const jalankanKonfirmasi = async (showConfirm: ReturnType<typeof vi.fn>) => {
    expect(showConfirm).toHaveBeenCalledTimes(1);
    await act(async () => { await showConfirm.mock.calls[0][2](); });
  };
  const bukaDusun = () => fireEvent.click(screen.getByRole("button", { name: "Dusun Krajan, 2 RT" }));

  it("tambah dusun", async () => {
    renderDusun();
    fireEvent.click(screen.getByRole("button", { name: /Tambah Dusun Baru/ }));
    isiModal("Tambah Dusun Baru", "Sumberejo");
    await tunggu();
    expect(h.updateSettings).toHaveBeenCalledWith({
      dusunList: ["Krajan", "Sumberejo"], rtPerDusun: { Krajan: ["01", "02"], Sumberejo: [] },
    });
    expect(h.saveActivityLog).toHaveBeenCalledWith("ubah_dusun_rt", "Tambah dusun: Sumberejo", ...PELAKU);
  });

  it("tambah dusun bernama sama ditolak: tidak menyimpan, tidak mencatat", async () => {
    renderDusun();
    fireEvent.click(screen.getByRole("button", { name: /Tambah Dusun Baru/ }));
    isiModal("Tambah Dusun Baru", "Krajan");
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith("Nama dusun sudah ada"));
    expect(h.updateSettings).not.toHaveBeenCalled();
    expect(h.saveActivityLog).not.toHaveBeenCalled();
  });

  it("ubah nama dusun", async () => {
    renderDusun();
    fireEvent.click(screen.getByRole("button", { name: "Ubah nama dusun Krajan" }));
    isiModal("Edit Nama Dusun", "Krajan Barat");
    await tunggu();
    expect(h.saveActivityLog).toHaveBeenCalledWith("ubah_dusun_rt", "Ubah nama dusun: Krajan → Krajan Barat", ...PELAKU);
  });

  it("ubah nama dusun tanpa perubahan: tidak menyimpan, tidak mencatat", async () => {
    renderDusun();
    fireEvent.click(screen.getByRole("button", { name: "Ubah nama dusun Krajan" }));
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    await act(async () => {});
    expect(h.updateSettings).not.toHaveBeenCalled();
    expect(h.saveActivityLog).not.toHaveBeenCalled();
  });

  it("hapus dusun (lewat dialog konfirmasi) menyebut jumlah RT yang ikut terhapus", async () => {
    const showConfirm = renderDusun();
    fireEvent.click(screen.getByRole("button", { name: "Hapus dusun Krajan" }));
    expect(h.saveActivityLog).not.toHaveBeenCalled(); // belum dikonfirmasi → belum ada log
    await jalankanKonfirmasi(showConfirm);
    await tunggu();
    expect(h.saveActivityLog).toHaveBeenCalledWith("ubah_dusun_rt", "Hapus dusun: Krajan (beserta 2 RT)", ...PELAKU);
  });

  it("tambah RT", async () => {
    renderDusun();
    bukaDusun();
    fireEvent.click(screen.getByRole("button", { name: /Tambah RT di Krajan/ }));
    isiModal("Tambah RT — Krajan", "03");
    await tunggu();
    expect(h.saveActivityLog).toHaveBeenCalledWith("ubah_dusun_rt", "Tambah RT: 03 (dusun: Krajan)", ...PELAKU);
  });

  it("tambah RT yang sudah ada ditolak: tidak mencatat", async () => {
    renderDusun();
    bukaDusun();
    fireEvent.click(screen.getByRole("button", { name: /Tambah RT di Krajan/ }));
    isiModal("Tambah RT — Krajan", "01");
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith("RT sudah ada"));
    expect(h.saveActivityLog).not.toHaveBeenCalled();
  });

  it("hapus RT (lewat dialog konfirmasi)", async () => {
    const showConfirm = renderDusun();
    bukaDusun();
    fireEvent.click(screen.getByRole("button", { name: "Hapus 01 dari Dusun Krajan" }));
    await jalankanKonfirmasi(showConfirm);
    await tunggu();
    expect(h.updateSettings).toHaveBeenCalledWith({ rtPerDusun: { Krajan: ["02"] } });
    expect(h.saveActivityLog).toHaveBeenCalledWith("ubah_dusun_rt", "Hapus RT: 01 (dusun: Krajan)", ...PELAKU);
  });

  it("gagal menyimpan → tidak ada log", async () => {
    h.updateSettings.mockRejectedValue(new Error("offline"));
    renderDusun();
    fireEvent.click(screen.getByRole("button", { name: /Tambah Dusun Baru/ }));
    isiModal("Tambah Dusun Baru", "Sumberejo");
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith("Gagal menyimpan"));
    expect(h.saveActivityLog).not.toHaveBeenCalled();
  });

  it("log gagal ditulis → penyimpanan dusun TETAP sukses", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    renderDusun();
    fireEvent.click(screen.getByRole("button", { name: /Tambah Dusun Baru/ }));
    isiModal("Tambah Dusun Baru", "Sumberejo");
    await waitFor(() => expect(h.toast.success).toHaveBeenCalledWith("Tersimpan"));
    await tunggu();
    expect(h.toast.error).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

// ─── Info organisasi ─────────────────────────────────────────────────────────
describe("Info organisasi → log ubah_info_organisasi (hanya nama field)", () => {
  const ubah = () => fireEvent.click(screen.getByRole("button", { name: /Ubah Info/ }));
  const simpan = () => fireEvent.click(screen.getByRole("button", { name: /Simpan/ }));
  const isi = (label: string, nilai: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: nilai } });

  it("satu field berubah → hanya namanya yang dicatat, bukan isinya", async () => {
    render(<InfoOrganisasiSection settings={settings()} />);
    ubah(); isi("Nama Organisasi", "HIPPAM Baru"); simpan();
    await tunggu();
    expect(h.updateSettings).toHaveBeenCalledWith({ namaOrganisasi: "HIPPAM Baru", desa: "Karang Sengon", kecamatan: "Klabang" });
    const [aksi, detail] = h.saveActivityLog.mock.calls[0];
    expect(aksi).toBe("ubah_info_organisasi");
    expect(detail).toBe("Info organisasi diubah: Nama Organisasi");
    expect(detail).not.toContain("HIPPAM Baru");
  });

  it("dua field berubah → keduanya disebut berurutan", async () => {
    render(<InfoOrganisasiSection settings={settings()} />);
    ubah(); isi("Nama Organisasi", "PAM Lain"); isi("Kecamatan", "Kecamatan Lain"); simpan();
    await tunggu();
    expect(h.saveActivityLog).toHaveBeenCalledWith("ubah_info_organisasi", "Info organisasi diubah: Nama Organisasi, Kecamatan", ...PELAKU);
  });

  it("disimpan tanpa perubahan nyata (spasi saja) → penyimpanan lama tetap jalan, tetapi tidak ada log", async () => {
    render(<InfoOrganisasiSection settings={settings()} />);
    ubah(); isi("Nama Desa", "  Karang Sengon  "); simpan();
    await waitFor(() => expect(h.toast.success).toHaveBeenCalledWith("Info organisasi tersimpan"));
    expect(h.updateSettings).toHaveBeenCalledTimes(1);
    expect(h.saveActivityLog).not.toHaveBeenCalled();
  });

  it("gagal menyimpan → tidak ada log", async () => {
    h.updateSettings.mockRejectedValue(new Error("offline"));
    render(<InfoOrganisasiSection settings={settings()} />);
    ubah(); isi("Nama Desa", "Desa Lain"); simpan();
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith("Gagal menyimpan"));
    expect(h.saveActivityLog).not.toHaveBeenCalled();
  });
});

// ─── Backup ──────────────────────────────────────────────────────────────────
describe("Backup → log export_backup / import_backup (hanya jumlah dokumen)", () => {
  const DATA = {
    version: "1.8.0", exportedAt: "2026-10-17T00:00:00.000Z",
    members: [{ id: "m1", email: "pelanggan@rahasia.id" }, { id: "m2" }],
    tagihan: [{ id: "t1" }],
    operasional: [{ id: "o1", label: "Gaji petugas" }],
    activityLog: [{ id: "l1", user: "admin@airku.id" }, { id: "l2" }, { id: "l3" }],
    hargaHistory: [{ id: "h1" }],
    settings: { kataSandi: "jangan-dicatat" },
  };
  const DETAIL = (awal: string) => `${awal}: 8 dokumen (pelanggan 2, tagihan 1, pengeluaran 1, riwayat tarif 1, log 3)`;

  let klik: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    (URL as unknown as Record<string, unknown>).createObjectURL = vi.fn(() => "blob:uji");
    (URL as unknown as Record<string, unknown>).revokeObjectURL = vi.fn();
    klik = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    h.exportBackup.mockResolvedValue(DATA);
    h.importBackup.mockResolvedValue(undefined);
  });
  afterEach(() => { klik.mockRestore(); });

  it("Export berhasil: berkas diunduh, lalu log memuat jumlah per koleksi tanpa isi, email, atau kata sandi", async () => {
    render(<BackupSection showConfirm={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Export Backup/ }));
    await tunggu();
    expect(klik).toHaveBeenCalledTimes(1);
    expect(h.toast.success).toHaveBeenCalledWith("Backup berhasil diunduh.");
    const [aksi, detail, email, peran] = h.saveActivityLog.mock.calls[0];
    expect([aksi, detail, email, peran]).toEqual(["export_backup", DETAIL("Export backup"), ...PELAKU]);
    for (const terlarang of ["@", "rahasia", "Gaji", "kataSandi", "jangan-dicatat"]) expect(detail).not.toContain(terlarang);
  });

  it("Export gagal (backup tidak bisa dibuat) → tidak ada log", async () => {
    h.exportBackup.mockRejectedValue(new Error("offline"));
    render(<BackupSection showConfirm={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Export Backup/ }));
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith("Gagal membuat backup"));
    expect(h.saveActivityLog).not.toHaveBeenCalled();
  });

  it("log Export gagal ditulis → unduhan TETAP sukses", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    render(<BackupSection showConfirm={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Export Backup/ }));
    await waitFor(() => expect(h.toast.success).toHaveBeenCalledWith("Backup berhasil diunduh."));
    await tunggu();
    expect(h.toast.error).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  const pilihBerkas = (isi: unknown) => {
    const berkas = new File([typeof isi === "string" ? isi : JSON.stringify(isi)], "airku-backup.json", { type: "application/json" });
    fireEvent.change(screen.getByLabelText("Pilih berkas backup"), { target: { files: [berkas] } });
  };

  it("Import: dicatat SETELAH dikonfirmasi dan dipulihkan; hanya jumlah dokumen", async () => {
    const showConfirm = vi.fn();
    render(<BackupSection showConfirm={showConfirm} />);
    pilihBerkas(DATA);
    await waitFor(() => expect(showConfirm).toHaveBeenCalledTimes(1));
    expect(h.saveActivityLog).not.toHaveBeenCalled(); // dialog baru muncul → belum ada log
    await act(async () => { await showConfirm.mock.calls[0][2](); });
    await tunggu();
    expect(h.importBackup).toHaveBeenCalledWith(DATA);
    expect(h.toast.success).toHaveBeenCalledWith("Import selesai — 4 dokumen dipulihkan");
    const [aksi, detail] = h.saveActivityLog.mock.calls[0];
    expect([aksi, detail]).toEqual(["import_backup", DETAIL("Import backup")]);
    for (const terlarang of ["@", "rahasia", "Gaji", "kataSandi"]) expect(detail).not.toContain(terlarang);
  });

  it("Import dibatalkan (konfirmasi tidak dijalankan) → tidak ada pemulihan, tidak ada log", async () => {
    const showConfirm = vi.fn();
    render(<BackupSection showConfirm={showConfirm} />);
    pilihBerkas(DATA);
    await waitFor(() => expect(showConfirm).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(h.importBackup).not.toHaveBeenCalled();
    expect(h.saveActivityLog).not.toHaveBeenCalled();
  });

  // v1.8.1 P1 (SPEC §17.2e): pesan gagal di tengah jalan kini menyebut bahwa impor aman diulang (teks Tahap 3:
  // "Gagal mengimpor backup" — DIUBAH SADAR).
  const PESAN_GAGAL_IMPOR = "Gagal mengimpor backup. Sebagian data mungkin sudah masuk — aman diulang: data dengan ID sama hanya ditimpa, tidak digandakan.";

  it("Import gagal (importBackup menolak) → pesan 'aman diulang'; tidak ada log", async () => {
    h.importBackup.mockRejectedValue(new Error("gagal"));
    const showConfirm = vi.fn();
    render(<BackupSection showConfirm={showConfirm} />);
    pilihBerkas(DATA);
    await waitFor(() => expect(showConfirm).toHaveBeenCalledTimes(1));
    await act(async () => { await showConfirm.mock.calls[0][2](); });
    expect(h.toast.error).toHaveBeenCalledWith(PESAN_GAGAL_IMPOR);
    expect(h.saveActivityLog).not.toHaveBeenCalled();
  });

  it("importBackup menolak berkas salah bentuk (kode backup-tidak-valid) → pesan jelas dari importBackup ditampilkan apa adanya", async () => {
    const pesan = 'Berkas backup tidak valid: data pengeluaran ("operasional") harus berupa daftar. Tidak ada data yang diubah.';
    h.importBackup.mockRejectedValue(Object.assign(new Error(pesan), { code: "backup-tidak-valid" }));
    const showConfirm = vi.fn();
    render(<BackupSection showConfirm={showConfirm} />);
    pilihBerkas(DATA);
    await waitFor(() => expect(showConfirm).toHaveBeenCalledTimes(1));
    await act(async () => { await showConfirm.mock.calls[0][2](); });
    expect(h.toast.error).toHaveBeenCalledTimes(1);
    expect(h.toast.error).toHaveBeenCalledWith(pesan);
    expect(h.saveActivityLog).not.toHaveBeenCalled();
  });

  it("members bukan daftar → 'File backup tidak valid' SEBELUM dialog (tanpa log, tanpa impor)", async () => {
    const showConfirm = vi.fn();
    render(<BackupSection showConfirm={showConfirm} />);
    pilihBerkas({ version: "1.8.0", members: "bukan daftar", tagihan: [] });
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith("File backup tidak valid"));
    expect(showConfirm).not.toHaveBeenCalled();
    expect(h.importBackup).not.toHaveBeenCalled();
    expect(h.saveActivityLog).not.toHaveBeenCalled();
  });

  it("berkas TANPA koleksi opsional: dialog menghitung yang ada; impor jalan; log mencatat 0 untuk yang hilang", async () => {
    const tanpaOpsional = { version: "1.8.0", members: [{ id: "m1" }, { id: "m2" }], tagihan: [{ id: "t1" }] };
    const showConfirm = vi.fn();
    render(<BackupSection showConfirm={showConfirm} />);
    pilihBerkas(tanpaOpsional);
    await waitFor(() => expect(showConfirm).toHaveBeenCalledTimes(1));
    expect(showConfirm.mock.calls[0][1]).toBe("Import 3 dokumen?\nData yang sudah ada akan ditimpa jika ID sama.");
    await act(async () => { await showConfirm.mock.calls[0][2](); });
    await tunggu();
    expect(h.importBackup).toHaveBeenCalledWith(tanpaOpsional);
    expect(h.toast.success).toHaveBeenCalledWith("Import selesai — 3 dokumen dipulihkan");
    expect(h.saveActivityLog.mock.calls[0][1]).toBe("Import backup: 3 dokumen (pelanggan 2, tagihan 1, pengeluaran 0, riwayat tarif 0, log 0)");
  });

  it("berkas bukan backup yang valid → ditolak sebelum dialog, tanpa log", async () => {
    const showConfirm = vi.fn();
    render(<BackupSection showConfirm={showConfirm} />);
    pilihBerkas({ foo: "bar" });
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledWith("File backup tidak valid"));
    expect(showConfirm).not.toHaveBeenCalled();
    expect(h.saveActivityLog).not.toHaveBeenCalled();
  });

  it("log Import gagal ditulis → pemulihan TETAP sukses", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    const showConfirm = vi.fn();
    render(<BackupSection showConfirm={showConfirm} />);
    pilihBerkas(DATA);
    await waitFor(() => expect(showConfirm).toHaveBeenCalledTimes(1));
    await act(async () => { await showConfirm.mock.calls[0][2](); });
    await waitFor(() => expect(h.toast.success).toHaveBeenCalledWith("Import selesai — 4 dokumen dipulihkan"));
    await tunggu();
    expect(h.toast.error).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
