"use client";
// #16a — Sub-komponen untuk stat summary tunggakan (kartu hero merah-tua, gaya prototipe)
import { formatRp } from "@/lib/helpers";

interface TunggakanSummaryProps {
  totalNominal: number;
  totalPelanggan: number;
  totalBulan: number;
  /** Jumlah bulan tanpa dokumen (turunan UI): bernominal Rp 0, tidak masuk Total Nominal. Pil tampil hanya bila > 0. */
  jumlahPerluDientry?: number;
}

export default function TunggakanSummary({
  totalNominal,
  totalPelanggan,
  totalBulan,
  jumlahPerluDientry = 0,
}: TunggakanSummaryProps) {
  return (
    <div className="card hero-tunggak">
      <div style={{ fontSize: 12, color: "rgba(255,255,255,.82)" }}>Total Nominal</div>
      <div className="mono" style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-1px", margin: "4px 0 14px", lineHeight: 1.05 }}>
        {formatRp(totalNominal)}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <span className="hero-pill">Pelanggan: {totalPelanggan} orang</span>
        <span className="hero-pill">Akumulasi Tunggak: {totalBulan} bulan</span>
        {jumlahPerluDientry > 0 && (
          <span className="hero-pill">Belum termasuk {jumlahPerluDientry} bulan Perlu Dientry</span>
        )}
      </div>
    </div>
  );
}
