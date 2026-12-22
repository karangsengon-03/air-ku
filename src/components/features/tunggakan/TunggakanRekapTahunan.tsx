"use client";
// Tahap 3 — Rekap tunggakan per tahun (TAMPILAN SAJA): mengelompokkan tunggakan yang SUDAH dimuat
// TunggakanView per tahun, tanpa query/skema baru. Permintaan pemilik: bulan tunggakan yang tersisa
// (belum bayar / telat bayar) dijumlahkan per tahun agar tidak perlu hitung manual.
import { CalendarRange } from "lucide-react";
import { formatRp } from "@/lib/helpers";
import { Tagihan } from "@/types";

export interface RekapTahun {
  tahun: number;
  jumlahPelanggan: number;
  jumlahBulan: number;
  totalNominal: number;
  /** Bulan yang belum pernah dientry (nominal belum diketahui → tidak ikut totalNominal). */
  jumlahBelumDientry: number;
}

const isBelumDientry = (t: Tagihan) => t.catatan === "belum-dientry";

// Agregat semua pelanggan per tahun, urut tahun terlama → terbaru.
export function hitungRekapTahunan(list: Tagihan[]): RekapTahun[] {
  const map = new Map<number, { members: Set<string>; bulan: number; nominal: number; belumDientry: number }>();
  for (const t of list) {
    let g = map.get(t.tahun);
    if (!g) { g = { members: new Set(), bulan: 0, nominal: 0, belumDientry: 0 }; map.set(t.tahun, g); }
    g.members.add(t.memberId);
    g.bulan += 1;
    g.nominal += t.total;
    if (isBelumDientry(t)) g.belumDientry += 1;
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([tahun, g]) => ({
      tahun,
      jumlahPelanggan: g.members.size,
      jumlahBulan: g.bulan,
      totalNominal: g.nominal,
      jumlahBelumDientry: g.belumDientry,
    }));
}

export interface TunggakanPerTahun {
  tahun: number;
  tagihan: Tagihan[];
  jumlahBulan: number;
  subtotal: number;
  jumlahBelumDientry: number;
}

// Satu pelanggan: tagihan tunggakannya dikelompokkan per tahun + subtotal (urut bulan naik di tiap tahun).
export function kelompokPerTahun(tagihan: Tagihan[]): TunggakanPerTahun[] {
  const map = new Map<number, TunggakanPerTahun>();
  for (const t of tagihan) {
    let g = map.get(t.tahun);
    if (!g) { g = { tahun: t.tahun, tagihan: [], jumlahBulan: 0, subtotal: 0, jumlahBelumDientry: 0 }; map.set(t.tahun, g); }
    g.tagihan.push(t);
    g.jumlahBulan += 1;
    g.subtotal += t.total;
    if (isBelumDientry(t)) g.jumlahBelumDientry += 1;
  }
  const out = Array.from(map.values()).sort((a, b) => a.tahun - b.tahun);
  for (const g of out) g.tagihan.sort((a, b) => a.bulan - b.bulan);
  return out;
}

export default function TunggakanRekapTahunan({ list }: { list: Tagihan[] }) {
  const rekap = hitungRekapTahunan(list);
  if (rekap.length === 0) return null;
  const totalNominal = rekap.reduce((a, r) => a + r.totalNominal, 0);
  const totalBulan = rekap.reduce((a, r) => a + r.jumlahBulan, 0);

  return (
    <div className="card" aria-label="Rekap tunggakan per tahun">
      <div className="row-10" style={{ alignItems: "center", padding: "14px 16px 10px" }}>
        <CalendarRange size={17} aria-hidden="true" style={{ color: "var(--color-primary-text)" }} />
        <b style={{ fontSize: "var(--fs-sm)", fontWeight: 800, color: "var(--color-txt)" }}>Rekap Tunggakan per Tahun</b>
      </div>
      {rekap.map((r) => (
        <div key={r.tahun} className="tg-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div className="flex-min">
            <div style={{ fontWeight: 800, fontSize: "var(--fs-md)", color: "var(--color-txt)" }}>{r.tahun}</div>
            <div className="label-sm" style={{ marginTop: 1 }}>
              {r.jumlahPelanggan} pelanggan · {r.jumlahBulan} bulan
              {r.jumlahBelumDientry > 0 && ` (${r.jumlahBelumDientry} Perlu Dientry)`}
            </div>
          </div>
          <b className="mono" style={{ fontSize: "var(--fs-md)", color: r.jumlahBelumDientry === r.jumlahBulan ? "var(--color-txt3)" : "var(--color-belum)", flexShrink: 0 }}>
            {/* Nominal 0 tetap tampil "Rp 0" (D11, menggantikan "—"); redup bila seluruh bulan tanpa dokumen */}
            {formatRp(r.totalNominal)}
          </b>
        </div>
      ))}
      {rekap.length > 1 && (
        <div className="tg-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, background: "var(--color-bg)" }}>
          <b style={{ fontSize: "var(--fs-sm)", color: "var(--color-txt2)" }}>Total semua tahun · {totalBulan} bulan</b>
          <b className="mono" style={{ fontSize: "var(--fs-md)", color: "var(--color-belum)" }}>{formatRp(totalNominal)}</b>
        </div>
      )}
    </div>
  );
}
