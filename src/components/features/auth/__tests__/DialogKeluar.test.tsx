// src/components/features/auth/__tests__/DialogKeluar.test.tsx
// v1.8.1 Tahap 5 — T13b (SPEC §17.4, P3b): SATU alur Keluar untuk Header dan Pengaturan.
// Yang dibuktikan: (a) dengan/tanpa akun tersimpan dan dengan/tanpa centang → signOut SELALU dipanggil;
// (b) kunci akun tersimpan terhapus HANYA bila dicentang (dipantau lewat vi.spyOn(Storage.prototype, ...));
// (c) kunci dihapus SEBELUM signOut dan log mendahului signOut; (d) Batal tidak mengubah apa pun;
// (e) log gagal/menggantung tak menahan Keluar; (f) Header dan LogoutSection memakai dialog yang sama (judul, pesan, gaya).

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import "@testing-library/jest-dom";

const h = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  signOut: vi.fn(),
  saveActivityLog: vi.fn(),
  setActiveBulanTahun: vi.fn(),
  toggleDarkMode: vi.fn(),
}));

vi.mock("@/store/useAppStore", () => ({ useAppStore: () => h.state }));
vi.mock("@/lib/firebase", () => ({ auth: { __auth: true }, db: {} }));
vi.mock("firebase/auth", () => ({ signOut: h.signOut }));
vi.mock("firebase/firestore", () => ({ doc: vi.fn(), updateDoc: vi.fn() }));
vi.mock("@/lib/db", () => ({ saveActivityLog: h.saveActivityLog }));
vi.mock("@/lib/toast", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import DialogKeluar, { pesanKeluar, JUDUL_KELUAR, LABEL_LUPAKAN } from "../DialogKeluar";
import Header from "@/components/layout/Header";
import { LogoutSection } from "@/components/features/settings/SettingsSections";

const PELAKU = { uid: "u1", email: "admin@airku.id", role: "admin", nama: "Admin Uji" };
const E = "airku_saved_email";
const P = "airku_saved_pw";

let spyRemove: ReturnType<typeof vi.spyOn>;
let spySet: ReturnType<typeof vi.spyOn>;
let spyClear: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  h.state = {
    userRole: PELAKU, settings: {}, isOnline: true, darkMode: false, showConfirm: vi.fn(),
    activeBulan: 9, activeTahun: 2026, setActiveBulanTahun: h.setActiveBulanTahun, toggleDarkMode: h.toggleDarkMode,
  };
  h.signOut.mockResolvedValue(undefined);
  h.saveActivityLog.mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.restoreAllMocks(); });

/** Pasang pemantau SETELAH localStorage diisi (isian awal tidak dihitung sebagai tulisan). */
function pantau() {
  spyRemove = vi.spyOn(Storage.prototype, "removeItem");
  spySet = vi.spyOn(Storage.prototype, "setItem");
  spyClear = vi.spyOn(Storage.prototype, "clear");
}
const tulisan = () => spyRemove.mock.calls.length + spySet.mock.calls.length + spyClear.mock.calls.length;
const akunTersimpan = () => { localStorage.setItem(E, "budi@gmail.com"); localStorage.setItem(P, "rahasia123"); localStorage.setItem("lain", "tetap"); };
const dialog = () => screen.getByRole("alertdialog");
const klikLanjut = () => fireEvent.click(screen.getByRole("button", { name: "Ya, Lanjutkan" }));

describe("pesanKeluar (murni)", () => {
  it("tanpa akun tersimpan: hanya kalimat dasar", () => {
    expect(pesanKeluar("a@b.id", false, false)).toBe("Yakin ingin keluar dari akun a@b.id?");
    expect(pesanKeluar("a@b.id", false, true)).toBe("Yakin ingin keluar dari akun a@b.id?"); // centang tak mungkin tanpa akun
  });
  it("ada akun, tidak dilupakan: menyebut tetap tersimpan (teks DEFAULT E4b)", () => {
    expect(pesanKeluar("a@b.id", true, false)).toBe("Yakin ingin keluar dari akun a@b.id?\nEmail dan kata sandi tetap tersimpan di perangkat ini.");
  });
  it("ada akun, dilupakan: memperingatkan penghapusan", () => {
    expect(pesanKeluar("a@b.id", true, true)).toContain("akan dihapus dari perangkat ini. Pastikan Anda masih ingat kata sandinya.");
  });
});

describe("DialogKeluar — tanpa akun tersimpan", () => {
  it("dialog biasa: judul, pesan dasar, TANPA kotak centang; Ya → log lalu signOut; nol tulisan localStorage", async () => {
    pantau();
    const onClose = vi.fn();
    render(<DialogKeluar onClose={onClose} />);
    expect(screen.getByRole("heading", { name: JUDUL_KELUAR })).toBeInTheDocument();
    expect(dialog()).toHaveTextContent("Yakin ingin keluar dari akun admin@airku.id?");
    expect(dialog()).not.toHaveTextContent("tetap tersimpan");
    expect(screen.queryByRole("checkbox")).toBeNull();
    klikLanjut();
    expect(onClose).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(h.signOut).toHaveBeenCalledTimes(1));
    expect(h.saveActivityLog).toHaveBeenCalledTimes(1);
    expect(h.saveActivityLog).toHaveBeenCalledWith("logout", "Logout: admin@airku.id", "admin@airku.id", "admin");
    expect(h.saveActivityLog.mock.invocationCallOrder[0]).toBeLessThan(h.signOut.mock.invocationCallOrder[0]);
    expect(h.signOut).toHaveBeenCalledWith({ __auth: true });
    expect(tulisan()).toBe(0);
  });

  it("akun tersimpan tidak lengkap (hanya email) = tidak dianggap ada akun: tanpa kotak centang", () => {
    localStorage.setItem(E, "budi@gmail.com");
    render(<DialogKeluar onClose={vi.fn()} />);
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
});

describe("DialogKeluar — dengan akun tersimpan", () => {
  it("kotak centang ada, TIDAK dicentang bawaan; pesan menyebut tetap tersimpan", () => {
    akunTersimpan();
    render(<DialogKeluar onClose={vi.fn()} />);
    const cb = screen.getByRole("checkbox", { name: LABEL_LUPAKAN });
    expect(cb).not.toBeChecked();
    expect(dialog()).toHaveTextContent("Email dan kata sandi tetap tersimpan di perangkat ini.");
  });

  it("TIDAK dicentang: signOut dipanggil, kunci akun TIDAK disentuh (nol tulisan, isi identik)", async () => {
    akunTersimpan();
    const sebelum = JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]));
    pantau();
    render(<DialogKeluar onClose={vi.fn()} />);
    klikLanjut();
    await waitFor(() => expect(h.signOut).toHaveBeenCalledTimes(1));
    expect(tulisan()).toBe(0);
    expect(JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]))).toBe(sebelum);
  });

  it("DICENTANG: pesan berubah; Ya → HANYA dua kunci akun dihapus (kunci lain utuh), dihapus SEBELUM signOut, signOut tetap dipanggil", async () => {
    akunTersimpan();
    pantau();
    render(<DialogKeluar onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("checkbox", { name: LABEL_LUPAKAN }));
    expect(dialog()).toHaveTextContent("akan dihapus dari perangkat ini");
    expect(dialog()).not.toHaveTextContent("tetap tersimpan");
    klikLanjut();
    await waitFor(() => expect(h.signOut).toHaveBeenCalledTimes(1));
    expect(spyRemove.mock.calls).toEqual([[E], [P]]);
    expect(spySet).not.toHaveBeenCalled();
    expect(spyClear).not.toHaveBeenCalled();
    expect(localStorage.getItem(E)).toBeNull();
    expect(localStorage.getItem(P)).toBeNull();
    expect(localStorage.getItem("lain")).toBe("tetap");
    const urutHapus = Math.max(...spyRemove.mock.invocationCallOrder);
    expect(urutHapus).toBeLessThan(h.signOut.mock.invocationCallOrder[0]);
  });

  it("dicentang lalu dicentang ulang (batal centang): kunci TIDAK dihapus", async () => {
    akunTersimpan();
    pantau();
    render(<DialogKeluar onClose={vi.fn()} />);
    const cb = screen.getByRole("checkbox", { name: LABEL_LUPAKAN });
    fireEvent.click(cb); fireEvent.click(cb);
    expect(cb).not.toBeChecked();
    klikLanjut();
    await waitFor(() => expect(h.signOut).toHaveBeenCalledTimes(1));
    expect(tulisan()).toBe(0);
  });

  it("Batal (juga saat dicentang): tutup saja — tanpa signOut, tanpa log, tanpa tulisan localStorage", () => {
    akunTersimpan();
    pantau();
    const onClose = vi.fn();
    render(<DialogKeluar onClose={onClose} />);
    fireEvent.click(screen.getByRole("checkbox", { name: LABEL_LUPAKAN }));
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(h.signOut).not.toHaveBeenCalled();
    expect(h.saveActivityLog).not.toHaveBeenCalled();
    expect(tulisan()).toBe(0);
  });
});

describe("DialogKeluar — log tidak menahan Keluar (P2 di jalur bersama)", () => {
  it("log MENOLAK → signOut tetap dipanggil", async () => {
    h.saveActivityLog.mockRejectedValue(new Error("log gagal"));
    render(<DialogKeluar onClose={vi.fn()} />);
    klikLanjut();
    await waitFor(() => expect(h.signOut).toHaveBeenCalledTimes(1));
  });

  it("log MENGGANTUNG → signOut dipanggil setelah 1500 ms (tidak lebih awal)", async () => {
    vi.useFakeTimers();
    try {
      h.saveActivityLog.mockImplementation(() => new Promise(() => {}));
      render(<DialogKeluar onClose={vi.fn()} />);
      klikLanjut();
      await vi.advanceTimersByTimeAsync(1499);
      expect(h.signOut).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(h.signOut).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("tanpa email pelaku → tidak ada log; signOut tetap; centang tetap menghapus kunci", async () => {
    h.state = { ...h.state, userRole: null };
    akunTersimpan();
    pantau();
    render(<DialogKeluar onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("checkbox", { name: LABEL_LUPAKAN }));
    klikLanjut();
    await waitFor(() => expect(h.signOut).toHaveBeenCalledTimes(1));
    expect(h.saveActivityLog).not.toHaveBeenCalled();
    expect(spyRemove.mock.calls).toEqual([[E], [P]]);
  });

  it("signOut gagal → galat dicatat ke konsol, tidak melempar ke UI", async () => {
    h.signOut.mockRejectedValue(new Error("signOut gagal"));
    render(<DialogKeluar onClose={vi.fn()} />);
    klikLanjut();
    await waitFor(() => expect(console.error).toHaveBeenCalled());
  });
});

describe("Header dan Pengaturan memakai SATU dialog yang sama", () => {
  const sidikDialog = () => ({
    judul: screen.getByRole("heading", { name: JUDUL_KELUAR }).textContent,
    pesan: dialog().querySelector("#keluar-message")?.textContent,
    gayaBahaya: !!screen.getByRole("button", { name: "Ya, Lanjutkan" }).className.includes("btn-danger"),
    tombol: screen.getAllByRole("button").map((b) => b.textContent),
  });

  it("Header: menu akun → Keluar membuka DialogKeluar (bukan showConfirm)", () => {
    render(<Header title="Dashboard" />);
    fireEvent.click(screen.getByRole("button", { name: "Menu akun pengguna" }));
    fireEvent.click(screen.getByRole("button", { name: /Keluar/ }));
    expect(dialog()).toBeInTheDocument();
    expect((h.state.showConfirm as ReturnType<typeof vi.fn>)).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: JUDUL_KELUAR })).toBeInTheDocument();
  });

  it("Pengaturan: baris Keluar membuka DialogKeluar", () => {
    render(<LogoutSection />);
    fireEvent.click(screen.getByRole("button", { name: /Keluar/ }));
    expect(dialog()).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: JUDUL_KELUAR })).toBeInTheDocument();
  });

  it("judul, pesan, gaya, dan tombol IDENTIK di kedua jalur (tanpa dan dengan akun tersimpan)", () => {
    for (const adaAkun of [false, true]) {
      localStorage.clear();
      if (adaAkun) akunTersimpan();
      const a = render(<Header title="Dashboard" />);
      fireEvent.click(screen.getByRole("button", { name: "Menu akun pengguna" }));
      fireEvent.click(screen.getByRole("button", { name: /Keluar/ }));
      const dariHeader = sidikDialog();
      a.unmount();
      const b = render(<LogoutSection />);
      fireEvent.click(screen.getByRole("button", { name: /Keluar/ }));
      const dariPengaturan = sidikDialog();
      b.unmount();
      expect(dariPengaturan.judul).toBe(dariHeader.judul);
      expect(dariPengaturan.pesan).toBe(dariHeader.pesan);
      expect(dariPengaturan.gayaBahaya).toBe(dariHeader.gayaBahaya);
      expect(dariPengaturan.gayaBahaya).toBe(true);
      expect(dariPengaturan.tombol.filter((t) => t === "Ya, Lanjutkan" || t === "Batal")).toEqual(dariHeader.tombol.filter((t) => t === "Ya, Lanjutkan" || t === "Batal"));
    }
  });

  it("dari Pengaturan: Ya → alur yang sama (log 'logout' lalu signOut)", async () => {
    render(<LogoutSection />);
    fireEvent.click(screen.getByRole("button", { name: /Keluar/ }));
    klikLanjut();
    await waitFor(() => expect(h.signOut).toHaveBeenCalledTimes(1));
    expect(h.saveActivityLog).toHaveBeenCalledWith("logout", "Logout: admin@airku.id", "admin@airku.id", "admin");
  });

  it("Header: dialog tertutup setelah Batal", async () => {
    render(<Header title="Dashboard" />);
    fireEvent.click(screen.getByRole("button", { name: "Menu akun pengguna" }));
    fireEvent.click(screen.getByRole("button", { name: /Keluar/ }));
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    await act(async () => {});
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});
