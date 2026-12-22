// src/app/(auth)/login/__tests__/LoginTersimpan.test.tsx
// v1.8.0 Tahap 4 — T9: Login akun tersimpan (SPEC §8, poin 11).
// Yang dibuktikan: (a) tombol "Masuk" jalur akun tersimpan NONAKTIF + teks "Memuat…" selama signIn tertunda,
// kembali aktif lewat try/finally; (b) render server = "tanpa akun" dan hidrasi dengan akun tersimpan tanpa galat;
// (c) pengguna TIDAK perlu mengetik: akun tersimpan tampil dan masuk dengan SATU tekan; (d) isi localStorage
// identik sebelum/sesudah; (e) jalur form, "Ganti Akun", "Batal" dan kontrak e2e/login.spec.ts tidak berubah.
// Firebase Auth, router, store, dan next/image di-mock. Jalankan: npm test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import "@testing-library/jest-dom";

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

import { auth } from "@/lib/firebase";
import LoginPage from "../page";

// ─── Alat bantu ──────────────────────────────────────────────────────────────

const EMAIL = "budi.santoso@gmail.com";
const SANDI = "rahasia123";
const AKUN = { airku_saved_email: EMAIL, airku_saved_pw: SANDI };

const isiLS = (o: Record<string, string>) => {
  for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v);
};
/** Foto seluruh localStorage (urut kunci) — dibandingkan sebelum/sesudah. */
const fotoLS = () =>
  JSON.stringify(
    Object.keys(localStorage)
      .sort()
      .map((k) => [k, localStorage.getItem(k)]),
  );

/** Pantau SETIAP tulisan ke localStorage (menulis ulang nilai yang sama pun terdeteksi). Dipulihkan oleh afterEach. */
function pantauTulisanLS() {
  const spy = [
    vi.spyOn(Storage.prototype, "setItem"),
    vi.spyOn(Storage.prototype, "removeItem"),
    vi.spyOn(Storage.prototype, "clear"),
  ];
  return () => spy.reduce((n, s) => n + s.mock.calls.length, 0);
}

function tertunda<T = unknown>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const tombolUtama = () => document.querySelector("button.btn-primary") as HTMLButtonElement;
const teksHalaman = () => (document.body.textContent ?? "").replace(/\s+/g, " ");
const GALAT_JARINGAN = { code: "auth/network-request-failed" };
const PESAN_JARINGAN = "Gagal terhubung ke server. Periksa koneksi internet Anda.";

beforeEach(() => {
  localStorage.clear();
  h.router.replace.mockReset();
  h.setPersistence.mockReset().mockResolvedValue(undefined);
  h.signIn.mockReset().mockResolvedValue({});
  h.store.firebaseUser = null;
  h.store.authLoading = false;
});

// Akar hidrasi dibuat manual (di luar RTL) → dibersihkan di sini, juga saat asersi gagal, agar tidak mencemari uji lain.
const akarHidrasi: Array<{ root: ReturnType<typeof hydrateRoot>; el: HTMLElement }> = [];

afterEach(async () => {
  for (const { root, el } of akarHidrasi.splice(0)) {
    await act(async () => {
      root.unmount();
    });
    el.remove();
  }
  vi.restoreAllMocks();
});

/** Hidrasi HTML server ke wadah baru; mengumpulkan galat pulih React DAN console.error. */
async function hidrasi(htmlServer: string) {
  const el = document.createElement("div");
  document.body.appendChild(el);
  el.innerHTML = htmlServer;
  const galatPulih: unknown[] = [];
  const galatKonsol = vi.spyOn(console, "error").mockImplementation(() => {});
  let root!: ReturnType<typeof hydrateRoot>;
  await act(async () => {
    root = hydrateRoot(el, <LoginPage />, { onRecoverableError: (e) => galatPulih.push(e) });
  });
  akarHidrasi.push({ root, el });
  return { el, galatPulih, galatKonsol };
}

// ─── Tampilan & masuk satu tekan ─────────────────────────────────────────────

describe("T9 — akun tersimpan tampil dan masuk sekali tekan", () => {
  it("menampilkan akun tersimpan (tanpa field form): Selamat Datang, email, Akun tersimpan, Masuk, Ganti Akun", () => {
    isiLS(AKUN);
    render(<LoginPage />);
    expect(screen.getByText("Selamat Datang")).toBeInTheDocument();
    expect(screen.getByText(EMAIL)).toBeInTheDocument();
    expect(screen.getByText("Akun tersimpan")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /masuk/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Ganti Akun" })).toBeInTheDocument();
    expect(document.querySelector("#login-email")).toBeNull();
    expect(document.querySelector("#login-password")).toBeNull();
  });

  it("sekali tekan Masuk: setPersistence lalu signIn dengan kredensial tersimpan (tanpa mengetik) → /dashboard", async () => {
    isiLS(AKUN);
    render(<LoginPage />);
    fireEvent.click(tombolUtama());
    await waitFor(() => expect(h.router.replace).toHaveBeenCalledTimes(1));
    expect(h.router.replace).toHaveBeenCalledWith("/dashboard");
    expect(h.signIn).toHaveBeenCalledTimes(1);
    expect(h.signIn).toHaveBeenCalledWith(auth, EMAIL, SANDI);
    expect(h.setPersistence).toHaveBeenCalledTimes(1);
    expect(h.setPersistence.mock.invocationCallOrder[0]).toBeLessThan(h.signIn.mock.invocationCallOrder[0]);
  });
});

// ─── (a) tombol nonaktif selama proses ───────────────────────────────────────

describe("T9 — tombol nonaktif selama signIn tertunda (poin 11a)", () => {
  it("nonaktif + teks \"Memuat…\" selama signIn tertunda; tekan lagi tidak memanggil signIn kedua; aktif lagi setelah selesai", async () => {
    isiLS(AKUN);
    const d = tertunda();
    h.signIn.mockReturnValue(d.promise);
    render(<LoginPage />);
    expect(tombolUtama()).toBeEnabled();
    expect(tombolUtama()).toHaveTextContent("Masuk");

    fireEvent.click(tombolUtama());
    await waitFor(() => expect(h.signIn).toHaveBeenCalledTimes(1));
    expect(tombolUtama()).toBeDisabled();
    expect(tombolUtama()).toHaveTextContent("Memuat…");
    expect(tombolUtama()).not.toHaveTextContent("Masuk");

    fireEvent.click(tombolUtama()); // dobel-ketuk saat tertunda
    expect(h.signIn).toHaveBeenCalledTimes(1);
    expect(h.router.replace).not.toHaveBeenCalled();

    await act(async () => {
      d.resolve({});
    });
    await waitFor(() => expect(h.router.replace).toHaveBeenCalledWith("/dashboard"));
    expect(h.router.replace).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(tombolUtama()).toBeEnabled()); // selaras jalur form: finally
    expect(tombolUtama()).toHaveTextContent("Masuk");
  });

  it("signIn gagal: pesan galat tampil, tombol aktif lagi (try/finally), tidak menuju /dashboard", async () => {
    isiLS(AKUN);
    const d = tertunda();
    h.signIn.mockReturnValue(d.promise);
    render(<LoginPage />);
    fireEvent.click(tombolUtama());
    await waitFor(() => expect(tombolUtama()).toBeDisabled());
    await act(async () => {
      d.reject(GALAT_JARINGAN);
    });
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(PESAN_JARINGAN));
    expect(tombolUtama()).toBeEnabled();
    expect(tombolUtama()).toHaveTextContent("Masuk");
    expect(h.router.replace).not.toHaveBeenCalled();
  });

  it("setPersistence menolak: tombol tidak macet (aktif lagi) dan signIn tidak dipanggil", async () => {
    isiLS(AKUN);
    h.setPersistence.mockRejectedValue(GALAT_JARINGAN);
    render(<LoginPage />);
    fireEvent.click(tombolUtama());
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(PESAN_JARINGAN));
    expect(tombolUtama()).toBeEnabled();
    expect(h.signIn).not.toHaveBeenCalled();
  });

  it("dapat dicoba lagi setelah gagal (sekali tekan → signIn kedua berhasil)", async () => {
    isiLS(AKUN);
    h.signIn.mockRejectedValueOnce(GALAT_JARINGAN).mockResolvedValueOnce({});
    render(<LoginPage />);
    fireEvent.click(tombolUtama());
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    await waitFor(() => expect(tombolUtama()).toBeEnabled());
    fireEvent.click(tombolUtama());
    await waitFor(() => expect(h.router.replace).toHaveBeenCalledWith("/dashboard"));
    expect(h.signIn).toHaveBeenCalledTimes(2);
    expect(h.signIn).toHaveBeenLastCalledWith(auth, EMAIL, SANDI);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("selama jalur tersimpan berjalan, tombol submit form (setelah Ganti Akun) ikut nonaktif — cegah dua signIn bersamaan", async () => {
    isiLS(AKUN);
    const d = tertunda();
    h.signIn.mockReturnValue(d.promise);
    render(<LoginPage />);
    fireEvent.click(tombolUtama());
    await waitFor(() => expect(tombolUtama()).toBeDisabled());
    fireEvent.click(screen.getByRole("button", { name: "Ganti Akun" }));
    const submit = document.querySelector("button[type=submit]") as HTMLButtonElement;
    expect(submit).toBeDisabled();
    expect(submit).toHaveTextContent("Memuat…");
    await act(async () => {
      d.resolve({});
    });
    await waitFor(() => expect(submit).toBeEnabled());
  });
});

// ─── (d) isi localStorage tidak berubah ──────────────────────────────────────

describe("T9 — isi localStorage akun tersimpan tidak berubah (SYARAT KERAS)", () => {
  it("identik sebelum/sesudah dan TANPA satu pun tulisan (setItem/removeItem/clear): saat tertunda, setelah sukses, dan setelah gagal", async () => {
    isiLS({ ...AKUN, kunci_lain: "nilai-lain" });
    const awal = fotoLS();
    const jumlahTulisan = pantauTulisanLS();

    // tertunda → sukses
    const d1 = tertunda();
    h.signIn.mockReturnValueOnce(d1.promise);
    const { unmount } = render(<LoginPage />);
    fireEvent.click(tombolUtama());
    await waitFor(() => expect(h.signIn).toHaveBeenCalledTimes(1));
    expect(fotoLS()).toBe(awal);
    expect(jumlahTulisan()).toBe(0);
    await act(async () => {
      d1.resolve({});
    });
    await waitFor(() => expect(h.router.replace).toHaveBeenCalledTimes(1));
    expect(fotoLS()).toBe(awal);
    expect(jumlahTulisan()).toBe(0);
    unmount();

    // gagal
    h.signIn.mockRejectedValueOnce(GALAT_JARINGAN);
    render(<LoginPage />);
    fireEvent.click(tombolUtama());
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(fotoLS()).toBe(awal);
    expect(jumlahTulisan()).toBe(0);
  });

  it("\"Ganti Akun\" dan \"Batal\" tidak menyentuh localStorage (hanya mengosongkan/memulihkan isian form)", () => {
    isiLS(AKUN);
    const awal = fotoLS();
    const jumlahTulisan = pantauTulisanLS();
    render(<LoginPage />);
    fireEvent.click(screen.getByRole("button", { name: "Ganti Akun" }));
    expect(fotoLS()).toBe(awal);
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(fotoLS()).toBe(awal);
    expect(jumlahTulisan()).toBe(0);
  });
});

// ─── (b) hidrasi ─────────────────────────────────────────────────────────────

describe("T9 — aman-hidrasi (poin 11b)", () => {
  // v1.8.1 Tahap 5 (P8, SPEC §17.8) — T9 DISESUAIKAN SADAR: render server dulu = form (mode "tanpa akun"); kini = PENAHAN
  // berukuran kartu tanpa input (aria-busy) sampai akun tersimpan dibaca. Bukti lengkap: LoginTanpaKilatan.test.tsx (T15).
  it("render server tidak bergantung pada localStorage: tanpa/dengan akun tersimpan menghasilkan HTML yang sama (penahan tanpa input, bukan form)", () => {
    const kosong = renderToString(<LoginPage />);
    isiLS(AKUN);
    const berisi = renderToString(<LoginPage />);
    expect(berisi).toBe(kosong);
    expect(kosong).toContain('aria-busy="true"');
    expect(kosong).not.toContain("login-email");
    expect(kosong).not.toContain("Akun tersimpan");
    expect(kosong).not.toContain(EMAIL);
  });

  it("server (tanpa localStorage) lalu hidrasi di klien dengan akun tersimpan: 0 galat hidrasi dan akun tersimpan tampil", async () => {
    const htmlServer = renderToString(<LoginPage />); // server: akun belum dibaca → penahan (v1.8.1: bukan form lagi)
    expect(htmlServer).not.toContain("login-email");
    isiLS(AKUN); // klien: ada akun tersimpan

    const { el, galatPulih, galatKonsol } = await hidrasi(htmlServer);

    expect(galatPulih).toEqual([]);
    expect(galatKonsol).not.toHaveBeenCalled();
    expect(el.textContent).toContain("Selamat Datang");
    expect(el.textContent).toContain(EMAIL);
    expect(el.textContent).toContain("Akun tersimpan");
    expect(el.querySelector("#login-email")).toBeNull();
  });

  it("hidrasi tanpa akun tersimpan juga bersih dan berakhir sebagai form", async () => {
    const htmlServer = renderToString(<LoginPage />);
    const { el, galatPulih, galatKonsol } = await hidrasi(htmlServer);
    expect(galatPulih).toEqual([]);
    expect(galatKonsol).not.toHaveBeenCalled();
    expect(el.querySelector("#login-email")).not.toBeNull();
  });
});

// ─── (e) perilaku lain tidak berubah ─────────────────────────────────────────

describe("T9 — perilaku lain tetap", () => {
  it("\"Ganti Akun\": form kosong; \"Batal\": kartu tersimpan kembali dan Masuk sekali tekan tetap memakai akun tersimpan", async () => {
    isiLS(AKUN);
    render(<LoginPage />);
    fireEvent.click(screen.getByRole("button", { name: "Ganti Akun" }));
    expect(screen.getByRole("heading", { name: "Ganti Akun" })).toBeInTheDocument();
    expect((document.querySelector("#login-email") as HTMLInputElement).value).toBe("");
    expect((document.querySelector("#login-password") as HTMLInputElement).value).toBe("");

    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(screen.getByText("Selamat Datang")).toBeInTheDocument();
    expect(document.querySelector("#login-email")).toBeNull();

    fireEvent.click(tombolUtama());
    await waitFor(() => expect(h.router.replace).toHaveBeenCalledWith("/dashboard"));
    expect(h.signIn).toHaveBeenCalledTimes(1);
    expect(h.signIn).toHaveBeenCalledWith(auth, EMAIL, SANDI);
  });

  it("akun tersimpan tidak lengkap (hanya email): form tampil dengan email terisi dan sandi kosong (paritas perilaku lama)", () => {
    isiLS({ airku_saved_email: EMAIL });
    render(<LoginPage />);
    expect(screen.queryByText("Akun tersimpan")).toBeNull();
    expect((document.querySelector("#login-email") as HTMLInputElement).value).toBe(EMAIL);
    expect((document.querySelector("#login-password") as HTMLInputElement).value).toBe("");
  });

  it("tanpa akun tersimpan: form manual, kontrak e2e/login.spec.ts (1 h1, #login-email, #login-password, label, 1 tombol Masuk, toggle sandi)", () => {
    render(<LoginPage />);
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    expect(document.querySelector("#login-email")).not.toBeNull();
    expect(document.querySelector("#login-password")).not.toBeNull();
    expect(document.querySelector("label[for='login-email']")?.textContent).toMatch(/email/i);
    expect(document.querySelector("label[for='login-password']")?.textContent).toMatch(/kata sandi/i);
    expect(screen.getAllByRole("button", { name: /masuk/i })).toHaveLength(1);
    expect(document.querySelector("button[type='button']")?.getAttribute("aria-label")).toBe("Tampilkan kata sandi");
    expect(screen.queryByText("Akun tersimpan")).toBeNull();
    expect(teksHalaman()).toContain("Manajemen Iuran Air Desa");
  });

  it("jalur form (isi manual): tombol nonaktif saat tertunda, signIn dengan isian, kredensial DISIMPAN ke localStorage seperti dulu", async () => {
    const d = tertunda();
    h.signIn.mockReturnValue(d.promise);
    render(<LoginPage />);
    fireEvent.change(document.querySelector("#login-email") as HTMLInputElement, { target: { value: " admin@airku.id " } });
    fireEvent.change(document.querySelector("#login-password") as HTMLInputElement, { target: { value: "sandi-baru" } });
    fireEvent.click(document.querySelector("button[type=submit]") as HTMLButtonElement);

    await waitFor(() => expect(h.signIn).toHaveBeenCalledTimes(1));
    expect(h.signIn).toHaveBeenCalledWith(auth, "admin@airku.id", "sandi-baru");
    const submit = document.querySelector("button[type=submit]") as HTMLButtonElement;
    expect(submit).toBeDisabled();
    expect(submit).toHaveTextContent("Memuat…");
    expect(localStorage.getItem("airku_saved_email")).toBeNull(); // belum berhasil → belum disimpan

    await act(async () => {
      d.resolve({});
    });
    await waitFor(() => expect(h.router.replace).toHaveBeenCalledWith("/dashboard"));
    expect(localStorage.getItem("airku_saved_email")).toBe("admin@airku.id");
    expect(localStorage.getItem("airku_saved_pw")).toBe("sandi-baru");
  });

  it("jalur form: validasi kosong menampilkan galat dan TIDAK memanggil signIn", async () => {
    render(<LoginPage />);
    fireEvent.click(document.querySelector("button[type=submit]") as HTMLButtonElement);
    await waitFor(() => expect(teksHalaman()).toContain("Email wajib diisi"));
    expect(teksHalaman()).toContain("Kata sandi wajib diisi");
    expect(h.signIn).not.toHaveBeenCalled();
  });

  it("sudah login (firebaseUser ada): langsung dialihkan ke /dashboard", () => {
    h.store.firebaseUser = { uid: "u1" };
    render(<LoginPage />);
    expect(h.router.replace).toHaveBeenCalledWith("/dashboard");
  });
});
