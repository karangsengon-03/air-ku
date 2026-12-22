// src/components/features/grafik/__tests__/AngkaGrafik.test.tsx
// v1.8.2 — "Tampilkan semua angka" pada Grafik (selaras prototipe). Murni tampilan: pemformat angka singkat
// dan baris petunjuk + tombol yang bisa dinyalakan/dimatikan.
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { formatAngkaSingkat, BarisAngka } from "../GrafikCharts";

describe("formatAngkaSingkat", () => {
  it("di bawah seribu apa adanya; ribuan jadi 'rb'; jutaan jadi 'jt' satu desimal (koma)", () => {
    expect(formatAngkaSingkat(0)).toBe("0");
    expect(formatAngkaSingkat(122)).toBe("122");
    expect(formatAngkaSingkat(450_000)).toBe("450rb");
    expect(formatAngkaSingkat(612_400)).toBe("612rb");
    expect(formatAngkaSingkat(1_250_000)).toBe("1,3jt");
    expect(formatAngkaSingkat(8_300_000)).toBe("8,3jt");
  });
  it("nilai bukan angka → teks kosong (tidak menampilkan NaN)", () => {
    expect(formatAngkaSingkat(NaN)).toBe("");
    expect(formatAngkaSingkat(Infinity)).toBe("");
  });
});

describe("BarisAngka", () => {
  it("mati: petunjuk + tombol 'Tampilkan semua' (aria-pressed=false); ketuk memanggil onToggle", () => {
    const onToggle = vi.fn();
    render(<BarisAngka aktif={false} onToggle={onToggle} />);
    expect(screen.getByText("Ketuk titik atau batang untuk lihat angkanya")).toBeTruthy();
    const tombol = screen.getByRole("button", { name: "Tampilkan semua" });
    expect(tombol.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(tombol);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
  it("hidup: tombol berubah 'Sembunyikan' (aria-pressed=true, kelas on)", () => {
    render(<BarisAngka aktif onToggle={() => {}} />);
    const tombol = screen.getByRole("button", { name: "Sembunyikan" });
    expect(tombol.getAttribute("aria-pressed")).toBe("true");
    expect(tombol.className).toContain("on");
  });
});
