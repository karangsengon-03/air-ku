import { describe, it, expect } from "vitest";
import { buatSapaan, daftarSapaan, namaPanggilan, waktuSapaan } from "../sapaan";

const pada = (bulan: number, tanggal: number, jam: number) => new Date(2026, bulan - 1, tanggal, jam, 0, 0);

describe("waktuSapaan", () => {
  it.each([[3, "larut"], [4, "pagi"], [10, "pagi"], [11, "siang"], [14, "siang"], [15, "sore"], [17, "sore"], [18, "malam"], [21, "malam"], [22, "larut"], [0, "larut"]])(
    "jam %i → %s", (jam, harapan) => expect(waktuSapaan(jam)).toBe(harapan));
});

describe("namaPanggilan", () => {
  it("kata pertama, atau dua kata bila diawali sapaan", () => {
    expect(namaPanggilan("Budi Santoso")).toBe("Budi");
    expect(namaPanggilan("Pak Slamet Riyadi")).toBe("Pak Slamet");
    expect(namaPanggilan("H. Umar")).toBe("H. Umar");
    expect(namaPanggilan("  ")).toBe("");
    expect(namaPanggilan(undefined)).toBe("");
  });
});

describe("daftarSapaan", () => {
  it("tidak pernah menyebut waktu yang salah, di semua hari dan jam setahun", () => {
    const boleh = { pagi: "pagi", siang: "siang", sore: "sore", malam: "malam", larut: "malam" } as const;
    for (let d = new Date(2026, 0, 1); d.getFullYear() === 2026; d.setDate(d.getDate() + 1)) {
      for (let jam = 0; jam < 24; jam++) {
        const sekarang = new Date(d.getFullYear(), d.getMonth(), d.getDate(), jam);
        for (const peran of ["admin", "viewer"] as const) {
          for (const kalimat of daftarSapaan({ sekarang, peran, online: true })) {
            for (const kata of ["pagi", "siang", "sore", "malam"]) {
              if (new RegExp(`\\b${kata}\\b`, "i").test(kalimat)) expect(kata, `${kalimat} @ ${sekarang.toString()}`).toBe(boleh[waktuSapaan(jam)]);
            }
          }
        }
      }
    }
  });

  it("warga mendapat pengingat iuran, petugas mendapat kalimat menagih", () => {
    const periode = pada(9, 26, 9); // Sabtu, dalam periode tagihan
    expect(daftarSapaan({ sekarang: periode, peran: "viewer", online: true })).toContain("Jangan lupa iuran air bulan ini{n}");
    expect(daftarSapaan({ sekarang: periode, peran: "viewer", online: true }).join()).not.toContain("menagih");
    expect(daftarSapaan({ sekarang: periode, peran: "penagih", online: true })).toContain("Waktunya menagih{n}, semangat!");
    expect(daftarSapaan({ sekarang: pada(9, 10, 9), peran: "penagih", online: true }).join()).not.toContain("menagih{n}");
  });

  it("hari penting, awal bulan, hari Jumat, dan tanpa sinyal", () => {
    expect(daftarSapaan({ sekarang: pada(8, 17, 9), online: true })[0]).toBe("Selamat Hari Kemerdekaan{n}");
    expect(daftarSapaan({ sekarang: pada(9, 2, 9), online: true })).toContain("Selamat datang di bulan September{n}");
    expect(daftarSapaan({ sekarang: pada(9, 4, 9), online: true })).toContain("Jumat berkah{n}");
    expect(daftarSapaan({ sekarang: pada(9, 4, 9), online: false }).every((s) => /sinyal/.test(s))).toBe(true);
  });
});

describe("buatSapaan", () => {
  const dasar = { sekarang: pada(9, 10, 9), peran: "admin" as const, online: true };

  it("menyisipkan nama, atau menghilangkannya bila kosong", () => {
    expect(buatSapaan({ ...dasar, nama: "Budi", acak: 0 })).toBe("Selamat pagi, Budi");
    expect(buatSapaan({ ...dasar, nama: "", acak: 0 })).toBe("Selamat pagi");
  });

  it("angka acak berbeda memberi kalimat berbeda; tidak pernah kosong atau menyisakan {n}", () => {
    const hasil = new Set<string>();
    for (let i = 0; i < 100; i++) hasil.add(buatSapaan({ ...dasar, nama: "Budi", acak: i / 100 }));
    expect(hasil.size).toBe(daftarSapaan(dasar).length);
    for (const s of hasil) expect(s).toMatch(/^[^{}]+$/);
    expect(buatSapaan({ ...dasar, acak: 0.999999 })).toBeTruthy();
  });
});
