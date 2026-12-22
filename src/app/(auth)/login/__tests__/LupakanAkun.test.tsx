// src/app/(auth)/login/__tests__/LupakanAkun.test.tsx
// v1.8.1 Tahap 5 — T13a (SPEC §17.4, P3a/c): tautan "Lupakan akun ini" pada kartu akun tersimpan.
// Yang dibuktikan: ketukan pertama HANYA menampilkan konfirmasi inline (nol tulisan); Batal = tidak ada perubahan;
// Lupakan = HANYA dua kunci dihapus (dipantau lewat vi.spyOn(Storage.prototype, ...)), kartu langsung jadi form KOSONG
// tanpa memuat ulang, sesi Firebase tidak disentuh (tanpa signIn/setPersistence), akun yang TIDAK dilupakan tetap masuk
// satu ketukan; dan literal kunci tidak lagi tersebar di kode aplikasi.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import "@testing-library/jest-dom";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const h = vi.hoisted(() => ({
  router: { replace: vi.fn() },
  setPersistence: vi.fn(),
  signIn: vi.fn(),
  store: { firebaseUser: null as unknown, authLoading: false },
}));

vi.mock("next/navigation", () => ({ useRouter: () => h.router }));
vi.mock("next/image", async () => {
  const { createElement } = await import("react");
  return { default: (p: { alt: string }) => createElement("img", { alt: p.alt }) };
});
vi.mock("@/lib/firebase", () => ({ auth: { nama: "auth-tiruan" } }));
vi.mock("firebase/auth", () => ({
  signInWithEmailAndPassword: (...a: unknown[]) => h.signIn(...a),
  setPersistence: (...a: unknown[]) => h.setPersistence(...a),
  browserLocalPersistence: { type: "LOCAL" },
}));
vi.mock("@/store/useAppStore", () => ({ useAppStore: () => h.store }));

import LoginPage from "../page";

const EMAIL = "budi.santoso@gmail.com";
const SANDI = "rahasia123";
const E = "airku_saved_email";
const P = "airku_saved_pw";
const PESAN = "Hapus email dan kata sandi tersimpan dari perangkat ini? Pastikan Anda masih ingat kata sandinya.";

let spyRemove: ReturnType<typeof vi.spyOn>;
let spySet: ReturnType<typeof vi.spyOn>;
let spyClear: ReturnType<typeof vi.spyOn>;

const akunTersimpan = () => { localStorage.setItem(E, EMAIL); localStorage.setItem(P, SANDI); localStorage.setItem("lain", "tetap"); };
const pantau = () => {
  spyRemove = vi.spyOn(Storage.prototype, "removeItem");
  spySet = vi.spyOn(Storage.prototype, "setItem");
  spyClear = vi.spyOn(Storage.prototype, "clear");
};
const tulisan = () => spyRemove.mock.calls.length + spySet.mock.calls.length + spyClear.mock.calls.length;
const foto = () => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]));
const tautan = () => screen.queryByRole("button", { name: "Lupakan akun ini" });
const tertunda = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((res) => { resolve = res; });
  return { promise, resolve };
};

beforeEach(() => {
  localStorage.clear();
  h.router.replace.mockReset();
  h.setPersistence.mockReset().mockResolvedValue(undefined);
  h.signIn.mockReset().mockResolvedValue({});
  h.store.firebaseUser = null;
  h.store.authLoading = false;
});
afterEach(() => { vi.restoreAllMocks(); });

describe("T13a — tautan pada kartu akun tersimpan", () => {
  it("kartu akun tersimpan: 'Ganti Akun' lalu 'Lupakan akun ini' (urutan), tombol utama tetap 'Masuk'", () => {
    akunTersimpan();
    render(<LoginPage />);
    const link = screen.getAllByRole("button").filter((b) => b.classList.contains("lgn-link")).map((b) => b.textContent);
    expect(link).toEqual(["Ganti Akun", "Lupakan akun ini"]);
    expect((document.querySelector("button.btn-primary") as HTMLElement).textContent).toContain("Masuk");
  });

  it("tanpa akun tersimpan (form manual): tidak ada tautan lupakan", () => {
    render(<LoginPage />);
    expect(tautan()).toBeNull();
  });

  it("hanya email tersimpan (form dengan email terisi): tidak ada tautan lupakan", () => {
    localStorage.setItem(E, EMAIL);
    render(<LoginPage />);
    expect(tautan()).toBeNull();
  });

  it("setelah 'Ganti Akun' (mode form): tidak ada tautan lupakan", () => {
    akunTersimpan();
    render(<LoginPage />);
    fireEvent.click(screen.getByRole("button", { name: "Ganti Akun" }));
    expect(tautan()).toBeNull();
  });
});

describe("T13a — konfirmasi inline", () => {
  it("ketukan pertama: konfirmasi inline dengan teks persis; tautan hilang; NOL tulisan localStorage; kartu tetap", () => {
    akunTersimpan();
    const sebelum = foto();
    pantau();
    render(<LoginPage />);
    fireEvent.click(tautan()!);
    expect(screen.getByRole("alertdialog")).toHaveTextContent(PESAN);
    expect(tautan()).toBeNull();
    expect(screen.getByRole("button", { name: "Batal" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lupakan" })).toBeInTheDocument();
    expect(screen.getByText(EMAIL)).toBeInTheDocument();
    expect(tulisan()).toBe(0);
    expect(foto()).toBe(sebelum);
  });

  it("Batal: konfirmasi hilang, tautan kembali, tidak ada perubahan apa pun; Masuk satu ketukan tetap memakai akun tersimpan", async () => {
    akunTersimpan();
    const sebelum = foto();
    pantau();
    render(<LoginPage />);
    fireEvent.click(tautan()!);
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(tautan()).not.toBeNull();
    expect(tulisan()).toBe(0);
    expect(foto()).toBe(sebelum);
    fireEvent.click(document.querySelector("button.btn-primary") as HTMLElement);
    await waitFor(() => expect(h.signIn).toHaveBeenCalledTimes(1));
    expect(h.signIn).toHaveBeenCalledWith({ nama: "auth-tiruan" }, EMAIL, SANDI);
  });
});

describe("T13a — Lupakan", () => {
  it("HANYA dua kunci dihapus (tanpa setItem/clear); kunci lain utuh", () => {
    akunTersimpan();
    pantau();
    render(<LoginPage />);
    fireEvent.click(tautan()!);
    fireEvent.click(screen.getByRole("button", { name: "Lupakan" }));
    expect(spyRemove.mock.calls).toEqual([[E], [P]]);
    expect(spySet).not.toHaveBeenCalled();
    expect(spyClear).not.toHaveBeenCalled();
    expect(localStorage.getItem(E)).toBeNull();
    expect(localStorage.getItem(P)).toBeNull();
    expect(localStorage.getItem("lain")).toBe("tetap");
  });

  it("kartu LANGSUNG jadi form KOSONG tanpa memuat ulang halaman (simpul h1 sama), judul 'Masuk', tanpa kartu tersimpan", () => {
    akunTersimpan();
    render(<LoginPage />);
    const h1 = document.querySelector("h1");
    fireEvent.click(tautan()!);
    fireEvent.click(screen.getByRole("button", { name: "Lupakan" }));
    expect(document.querySelector("h1")).toBe(h1);
    expect((document.querySelector("#login-email") as HTMLInputElement).value).toBe("");
    expect((document.querySelector("#login-password") as HTMLInputElement).value).toBe("");
    expect(screen.getByRole("heading", { name: "Masuk" })).toBeInTheDocument();
    expect(screen.queryByText("Akun tersimpan")).toBeNull();
    expect(screen.queryByText(EMAIL)).toBeNull();
    expect(tautan()).toBeNull();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("sesi Firebase tidak disentuh: tanpa signIn, tanpa setPersistence, tanpa pengalihan halaman", () => {
    akunTersimpan();
    render(<LoginPage />);
    fireEvent.click(tautan()!);
    fireEvent.click(screen.getByRole("button", { name: "Lupakan" }));
    expect(h.signIn).not.toHaveBeenCalled();
    expect(h.setPersistence).not.toHaveBeenCalled();
    expect(h.router.replace).not.toHaveBeenCalled();
  });

  it("sesudah dilupakan: login lewat form berhasil menyimpan akun baru seperti dulu (email lalu kata sandi)", async () => {
    akunTersimpan();
    render(<LoginPage />);
    fireEvent.click(tautan()!);
    fireEvent.click(screen.getByRole("button", { name: "Lupakan" }));
    pantau();
    fireEvent.change(document.querySelector("#login-email") as HTMLElement, { target: { value: "baru@desa.id" } });
    fireEvent.change(document.querySelector("#login-password") as HTMLElement, { target: { value: "sandi-baru" } });
    fireEvent.click(document.querySelector("button[type=submit]") as HTMLElement);
    await waitFor(() => expect(h.signIn).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(spySet).toHaveBeenCalledTimes(2));
    expect(spySet.mock.calls).toEqual([[E, "baru@desa.id"], [P, "sandi-baru"]]);
  });

  it("selama signIn jalur tersimpan tertunda: tautan lupakan nonaktif (tak bisa dilupakan di tengah proses)", async () => {
    akunTersimpan();
    const t = tertunda();
    h.signIn.mockReturnValue(t.promise);
    render(<LoginPage />);
    fireEvent.click(document.querySelector("button.btn-primary") as HTMLElement);
    await waitFor(() => expect(h.signIn).toHaveBeenCalledTimes(1));
    expect(tautan()).toBeDisabled();
    await act(async () => { t.resolve({}); });
  });

  it("konfirmasi terbuka lalu signIn berjalan: tombol Batal dan Lupakan ikut nonaktif", async () => {
    akunTersimpan();
    const t = tertunda();
    h.signIn.mockReturnValue(t.promise);
    render(<LoginPage />);
    fireEvent.click(tautan()!);
    fireEvent.click(document.querySelector("button.btn-primary") as HTMLElement);
    await waitFor(() => expect(h.signIn).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Lupakan" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Batal" })).toBeDisabled();
    await act(async () => { t.resolve({}); });
  });
});

describe("T13a/c — literal kunci hanya di satu modul", () => {
  const akar = join(__dirname, "..", "..", "..", "..");   // src/
  const semua = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) return n === "__tests__" ? [] : semua(p);
      return /\.(ts|tsx)$/.test(n) ? [p] : [];
    });
  it("'airku_saved_' hanya muncul di features/auth/akunTersimpan.ts (kode aplikasi, tanpa uji)", () => {
    const pemakai = semua(akar).filter((p) => readFileSync(p, "utf-8").includes("airku_saved_")).map((p) => p.slice(akar.length + 1));
    expect(pemakai).toEqual([join("components", "features", "auth", "akunTersimpan.ts")]);
  });
  it("halaman Login tidak lagi memuat literal kunci", () => {
    expect(readFileSync(join(__dirname, "..", "page.tsx"), "utf-8")).not.toMatch(/airku_saved_/);
  });
});
