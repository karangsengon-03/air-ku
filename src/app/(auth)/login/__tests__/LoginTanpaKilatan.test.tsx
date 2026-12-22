// src/app/(auth)/login/__tests__/LoginTanpaKilatan.test.tsx
// v1.8.1 Tahap 5 — T15 (SPEC §17.8, P8): Login tanpa kilatan, konsisten di ponsel cepat maupun lambat.
// Yang dibuktikan: (a) render server = PENAHAN berukuran kartu tanpa kontrol (tak ada input/tombol/form/tautan: tak ada yang
// bisa diketik sebelum JS aktif); (b) hidrasi dengan/tanpa/sebagian akun tersimpan = 0 galat dan hasil akhir benar (satu
// keputusan: kartu ATAU form, tak pernah keduanya, penahan hilang); (c) navigasi sisi-klien (tanpa hidrasi) langsung benar
// tanpa fase penahan; (d) tinggi blok penahan = elemen asli di kartu akun tersimpan; (e) halaman hasil hidrasi berfungsi.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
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

import LoginPage from "../page";

const EMAIL = "budi.santoso@gmail.com";
const SANDI = "rahasia123";
const isiAkun = () => { localStorage.setItem("airku_saved_email", EMAIL); localStorage.setItem("airku_saved_pw", SANDI); };

const akar: Array<{ root: { unmount: () => void }; el: HTMLElement }> = [];
beforeEach(() => {
  localStorage.clear();
  h.router.replace.mockReset();
  h.setPersistence.mockReset().mockResolvedValue(undefined);
  h.signIn.mockReset().mockResolvedValue({});
  h.store.firebaseUser = null;
  h.store.authLoading = false;
});
afterEach(async () => {
  for (const { root, el } of akar.splice(0)) { await act(async () => { root.unmount(); }); el.remove(); }
  vi.restoreAllMocks();
});

async function hidrasi(htmlServer: string) {
  const el = document.createElement("div");
  document.body.appendChild(el);
  el.innerHTML = htmlServer;
  const galatPulih: unknown[] = [];
  const galatKonsol = vi.spyOn(console, "error").mockImplementation(() => {});
  let root!: ReturnType<typeof hydrateRoot>;
  await act(async () => { root = hydrateRoot(el, <LoginPage />, { onRecoverableError: (e) => galatPulih.push(e) }); });
  akar.push({ root, el });
  return { el, galatPulih, galatKonsol };
}
const kontrol = (el: ParentNode) => el.querySelectorAll("input, textarea, select, button, form, a");

describe("T15a — render server = penahan tanpa kontrol", () => {
  it("HTML server: aria-busy, role status, 5 blok skeleton; TANPA input/tombol/form/tautan/teks akun", () => {
    const html = renderToString(<LoginPage />);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('role="status"');
    expect((html.match(/class="skeleton"/g) ?? []).length).toBe(5);
    expect(html).not.toMatch(/<(input|textarea|select|button|form|a)[\s>]/);
    for (const jangan of ["login-email", "login-password", "Selamat Datang", "Akun tersimpan", "Ganti Akun", "Lupakan", "Masuk", EMAIL]) {
      expect(html).not.toContain(jangan);
    }
    expect(html).toContain("lgn-card"); // bingkai kartu tetap ada → tata letak sama
  });

  it("keadaan PRA-hidrasi (HTML server sudah tampil, JS belum aktif): tidak ada satu pun kontrol yang bisa diketik", () => {
    const el = document.createElement("div");
    el.innerHTML = renderToString(<LoginPage />);
    expect(kontrol(el).length).toBe(0);
  });

  it("tinggi blok penahan = elemen asli kartu akun tersimpan, diukur di browser (judul 21, akun 70, tombol 56, dua tautan 44)", () => {
    const html = renderToString(<LoginPage />);
    const tinggi = [...html.matchAll(/class="skeleton" style="([^"]*)"/g)].map((m) => /height:(\d+)px/.exec(m[1])?.[1]);
    expect(tinggi).toEqual(["21", "70", "56", "44", "44"]);
  });
});

describe("T15b — hidrasi: 0 galat dan hasil akhir benar", () => {
  it("dengan akun tersimpan: kartu akun (Selamat Datang, email, Masuk, Ganti Akun, Lupakan akun ini); penahan hilang; tanpa form", async () => {
    const htmlServer = renderToString(<LoginPage />);
    isiAkun();
    const { el, galatPulih, galatKonsol } = await hidrasi(htmlServer);
    expect(galatPulih).toEqual([]);
    expect(galatKonsol).not.toHaveBeenCalled();
    expect(el.querySelector("[aria-busy]")).toBeNull();
    expect(el.querySelector(".skeleton")).toBeNull();
    expect(el.textContent).toContain("Selamat Datang");
    expect(el.textContent).toContain(EMAIL);
    expect(el.textContent).toContain("Akun tersimpan");
    expect([...el.querySelectorAll("button")].map((b) => b.textContent?.trim())).toEqual(["Masuk", "Ganti Akun", "Lupakan akun ini"]);
    expect(el.querySelector("#login-email")).toBeNull();
  });

  it("tanpa akun tersimpan: form manual lengkap; penahan hilang; tanpa kartu akun", async () => {
    const htmlServer = renderToString(<LoginPage />);
    const { el, galatPulih, galatKonsol } = await hidrasi(htmlServer);
    expect(galatPulih).toEqual([]);
    expect(galatKonsol).not.toHaveBeenCalled();
    expect(el.querySelector("[aria-busy]")).toBeNull();
    expect(el.querySelector(".skeleton")).toBeNull();
    expect(el.querySelector("#login-email")).not.toBeNull();
    expect(el.querySelector("#login-password")).not.toBeNull();
    expect(el.textContent).not.toContain("Akun tersimpan");
    expect(el.querySelector(".lgn-saved")).toBeNull();
  });

  it("hanya email tersimpan: form dengan email terisi dan sandi kosong (paritas perilaku lama)", async () => {
    const htmlServer = renderToString(<LoginPage />);
    localStorage.setItem("airku_saved_email", EMAIL);
    const { el, galatPulih } = await hidrasi(htmlServer);
    expect(galatPulih).toEqual([]);
    expect((el.querySelector("#login-email") as HTMLInputElement).value).toBe(EMAIL);
    expect((el.querySelector("#login-password") as HTMLInputElement).value).toBe("");
  });

  it("hanya sandi tersimpan (tanpa email): form dengan sandi terisi dan email kosong (paritas perilaku lama)", async () => {
    const htmlServer = renderToString(<LoginPage />);
    localStorage.setItem("airku_saved_pw", SANDI);
    const { el, galatPulih } = await hidrasi(htmlServer);
    expect(galatPulih).toEqual([]);
    expect((el.querySelector("#login-email") as HTMLInputElement).value).toBe("");
    expect((el.querySelector("#login-password") as HTMLInputElement).value).toBe(SANDI);
  });

  it("satu keputusan: setelah hidrasi TIDAK PERNAH ada kartu akun dan form bersamaan (kedua kasus)", async () => {
    for (const adaAkun of [true, false]) {
      localStorage.clear();
      if (adaAkun) isiAkun();
      const { el } = await hidrasi(renderToString(<LoginPage />));
      const kartu = el.querySelector(".lgn-saved") !== null;
      const form = el.querySelector("#login-email") !== null;
      expect(kartu).toBe(adaAkun);
      expect(form).toBe(!adaAkun);
    }
  });

  it("halaman hasil hidrasi berfungsi: Masuk satu ketukan memakai akun tersimpan", async () => {
    const htmlServer = renderToString(<LoginPage />);
    isiAkun();
    const { el } = await hidrasi(htmlServer);
    await act(async () => { fireEvent.click(el.querySelector("button.btn-primary") as HTMLElement); });
    await waitFor(() => expect(h.signIn).toHaveBeenCalledTimes(1));
    expect(h.signIn).toHaveBeenCalledWith({ nama: "auth-tiruan" }, EMAIL, SANDI);
  });
});

describe("T15c — navigasi sisi-klien (tanpa hidrasi) langsung benar, tanpa fase penahan", () => {
  async function renderKlien() {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const root = createRoot(el);
    akar.push({ root, el });
    vi.spyOn(console, "error").mockImplementation(() => {});
    // flushSync = HANYA commit pertama (tanpa efek pasif): bila penahan sempat tampil, ia terlihat di sini
    flushSync(() => { root.render(<LoginPage />); });
    return el;
  }

  it("dengan akun tersimpan: commit PERTAMA sudah kartu akun (tanpa penahan)", async () => {
    isiAkun();
    const el = await renderKlien();
    expect(el.querySelector("[aria-busy]")).toBeNull();
    expect(el.querySelector(".skeleton")).toBeNull();
    expect(el.textContent).toContain(EMAIL);
  });

  it("tanpa akun tersimpan: commit PERTAMA sudah form (tanpa penahan)", async () => {
    const el = await renderKlien();
    expect(el.querySelector("[aria-busy]")).toBeNull();
    expect(el.querySelector(".skeleton")).toBeNull();
    expect(el.querySelector("#login-email")).not.toBeNull();
  });
});
