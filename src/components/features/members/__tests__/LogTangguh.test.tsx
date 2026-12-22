// src/components/features/members/__tests__/LogTangguh.test.tsx
// v1.8.1 Tahap 5 — T12 (SPEC §17.3, P2): wiring NYATA tiga titik log Pelanggan (hapus_member, edit_member, tambah_member).
// (a) log berhasil → sekali, kode + teks + pelaku sama seperti sebelum v1.8.1; (b) log MENOLAK → aksi tetap sukses;
// (c) log MENGGANTUNG → aksi tidak menunggu.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

const h = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  showConfirm: vi.fn(),
  deleteMember: vi.fn(),
  cekMemberPunyaTagihan: vi.fn(),
  getTagihanByMember: vi.fn(),
  saveMember: vi.fn(),
  updateMember: vi.fn(),
  saveActivityLog: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/store/useAppStore", () => ({ useAppStore: () => h.state }));
vi.mock("@/lib/db", () => ({
  deleteMember: h.deleteMember,
  cekMemberPunyaTagihan: h.cekMemberPunyaTagihan,
  getTagihanByMember: h.getTagihanByMember,
  saveMember: h.saveMember,
  cekNomorSambunganTerpakai: vi.fn().mockResolvedValue(false),
  updateMember: h.updateMember,
  saveActivityLog: h.saveActivityLog,
}));
vi.mock("@/lib/toast", () => ({ toast: h.toast }));

import MembersView from "../MembersView";
import MemberForm from "../MemberForm";

const PELAKU = { uid: "u1", email: "admin@airku.id", role: "admin", nama: "Admin" };
const MEMBER = {
  id: "m1", nama: "BUDI SANTOSO", nomorSambungan: "001", alamat: "KARANG SENGON", rt: "01", dusun: "Krajan", status: "aktif",
};
const SETTINGS = { dusunList: ["Krajan"], rtPerDusun: { Krajan: ["01", "02"] }, nomorSambunganAkhir: 100 };

beforeEach(() => {
  vi.clearAllMocks();
  h.state = { members: [MEMBER], settings: SETTINGS, firebaseUser: { email: "admin@airku.id" }, userRole: PELAKU, showConfirm: h.showConfirm };
  h.cekMemberPunyaTagihan.mockResolvedValue(false);
  h.getTagihanByMember.mockResolvedValue([]);
  h.deleteMember.mockResolvedValue(undefined);
  h.saveMember.mockResolvedValue(undefined);
  h.updateMember.mockResolvedValue(undefined);
  h.saveActivityLog.mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

// ─── hapus_member ────────────────────────────────────────────────────────────
describe("Pelanggan · hapus_member", () => {
  async function hapus() {
    render(<MembersView />);
    fireEvent.click(screen.getByRole("button", { name: /Hapus pelanggan BUDI SANTOSO/ }));
    await waitFor(() => expect(h.showConfirm).toHaveBeenCalledTimes(1));
    await act(async () => { await h.showConfirm.mock.calls[0][2](); });
  }

  it("log berhasil: sekali, kode hapus_member, teks dan pelaku sama; pelanggan dihapus", async () => {
    await hapus();
    expect(h.deleteMember).toHaveBeenCalledWith("m1");
    expect(h.saveActivityLog).toHaveBeenCalledTimes(1);
    expect(h.saveActivityLog).toHaveBeenCalledWith("hapus_member", "Hapus pelanggan: BUDI SANTOSO (001)", "admin@airku.id", "admin");
    expect(h.toast.success).toHaveBeenCalledWith("Pelanggan dihapus.");
  });

  it("log MENOLAK → pelanggan TETAP terhapus: toast sukses, tanpa toast galat", async () => {
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    await hapus();
    expect(h.deleteMember).toHaveBeenCalledTimes(1);
    expect(h.toast.success).toHaveBeenCalledWith("Pelanggan dihapus.");
    expect(h.toast.error).not.toHaveBeenCalled();
  });

  it("log MENGGANTUNG → tidak menunggu: toast sukses tetap muncul", async () => {
    h.saveActivityLog.mockImplementation(() => new Promise(() => {}));
    await hapus();
    expect(h.toast.success).toHaveBeenCalledWith("Pelanggan dihapus.");
  });
});

// ─── edit_member ─────────────────────────────────────────────────────────────
describe("Pelanggan · edit_member", () => {
  async function simpanEdit() {
    const onClose = vi.fn();
    render(<MemberForm editTarget={MEMBER as never} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Simpan Perubahan" }));
    await waitFor(() => expect(h.updateMember).toHaveBeenCalledTimes(1));
    return onClose;
  }

  it("log berhasil: sekali, kode edit_member, teks dan pelaku sama; formulir ditutup", async () => {
    const onClose = await simpanEdit();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(h.saveActivityLog).toHaveBeenCalledTimes(1);
    expect(h.saveActivityLog).toHaveBeenCalledWith("edit_member", "Edit pelanggan: BUDI SANTOSO (001)", "admin@airku.id", "admin");
    expect(h.toast.success).toHaveBeenCalledWith("Data pelanggan diperbarui.");
  });

  it("log MENOLAK → perubahan TETAP tersimpan: toast sukses, formulir tertutup, tanpa pesan galat", async () => {
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    const onClose = await simpanEdit();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(h.toast.success).toHaveBeenCalledWith("Data pelanggan diperbarui.");
    expect(screen.queryByText(/gagal/i)).toBeNull();
    expect(h.updateMember).toHaveBeenCalledTimes(1);
  });

  it("log MENGGANTUNG → formulir tetap tertutup tanpa menunggu", async () => {
    h.saveActivityLog.mockImplementation(() => new Promise(() => {}));
    const onClose = await simpanEdit();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(h.toast.success).toHaveBeenCalledWith("Data pelanggan diperbarui.");
  });
});

// ─── tambah_member ───────────────────────────────────────────────────────────
describe("Pelanggan · tambah_member", () => {
  async function simpanTambah() {
    h.state = { ...h.state, members: [] };
    const onClose = vi.fn();
    render(<MemberForm editTarget={null} onClose={onClose} />);
    fireEvent.change(screen.getByLabelText(/Nama Lengkap/), { target: { value: "siti aminah" } });
    fireEvent.change(screen.getByLabelText(/Dusun/), { target: { value: "Krajan" } });
    fireEvent.change(screen.getByLabelText(/Meter Awal Pertama/), { target: { value: "100" } });
    fireEvent.click(screen.getByRole("button", { name: "Tambah Pelanggan" }));
    await waitFor(() => expect(h.saveMember).toHaveBeenCalledTimes(1));
    return onClose;
  }

  it("log berhasil: sekali, kode tambah_member, teks dan pelaku sama; formulir ditutup", async () => {
    const onClose = await simpanTambah();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(h.saveActivityLog).toHaveBeenCalledTimes(1);
    const [aksi, detail, email, peran] = h.saveActivityLog.mock.calls[0];
    expect(aksi).toBe("tambah_member");
    expect(detail).toMatch(/^Tambah pelanggan baru: SITI AMINAH \(\d+\)$/);
    expect([email, peran]).toEqual(["admin@airku.id", "admin"]);
    expect(h.toast.success).toHaveBeenCalledWith("Pelanggan baru berhasil ditambahkan.");
  });

  it("log MENOLAK → pelanggan TETAP tersimpan: toast sukses, formulir tertutup, tanpa pesan galat", async () => {
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    const onClose = await simpanTambah();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(h.toast.success).toHaveBeenCalledWith("Pelanggan baru berhasil ditambahkan.");
    expect(screen.queryByText(/gagal/i)).toBeNull();
    expect(h.saveMember).toHaveBeenCalledTimes(1);
  });

  it("log MENGGANTUNG → tidak menunggu", async () => {
    h.saveActivityLog.mockImplementation(() => new Promise(() => {}));
    const onClose = await simpanTambah();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(h.toast.success).toHaveBeenCalledWith("Pelanggan baru berhasil ditambahkan.");
  });
});
