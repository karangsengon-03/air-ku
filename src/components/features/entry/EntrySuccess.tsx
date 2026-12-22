"use client";
// #16b — Sub-komponen tampilan sukses setelah entry
import { Check, User, Home } from "lucide-react";
import { useRouter } from "next/navigation";
import { formatRp, formatM3, type StatusTier } from "@/lib/helpers";

interface EntrySuccessProps {
  nama: string;
  bulanLabel: string;
  total: number;
  /** Status yang BENAR-BENAR tersimpan: lunas, ditagih (belum lewat batas), atau menunggak (belum bayar & lewat batas). */
  tier: StatusTier;
  isRata: boolean;
  meterAwal: number;
  meterAkhir: number;
  pemakaian: number;
  onReset: () => void;
}

export default function EntrySuccess({
  nama, bulanLabel, total, tier, isRata, meterAwal, meterAkhir, pemakaian, onReset,
}: EntrySuccessProps) {
  const router = useRouter();
  const lunas = tier === "lunas";
  const statusColor = tier === "lunas" ? "var(--color-lunas)" : tier === "ditagih" ? "var(--color-tunggakan)" : "var(--color-belum)";
  const statusText = tier === "lunas" ? "LUNAS" : tier === "ditagih" ? "DITAGIH" : "MENUNGGAK";

  return (
    <div className="col-12">
      <div style={{ textAlign: "center" }}>
        <div className="done-ok">
          <Check size={46} color="#fff" strokeWidth={2.6} aria-hidden="true" />
        </div>
        <h2 style={{ margin: 0, fontSize: "var(--fs-xl)", fontWeight: 800, letterSpacing: "-0.5px", color: "var(--color-txt)" }}>
          {lunas ? "Entry Bayar Berhasil!" : "Tagihan Berhasil Dicatat!"}
        </h2>
        <p className="label-sm" style={{ marginTop: 4 }}>{nama} · {bulanLabel}</p>
        {!lunas && (
          <p className="label-sm" style={{ marginTop: 2 }}>
            {tier === "menunggak" ? "Sudah lewat batas bayar — tandai lunas saat warga membayar." : "Tandai lunas saat warga membayar."}
          </p>
        )}
      </div>

      <div className="ticket">
        <div className="ticket-top">
          <span className="done-stamp" style={{ color: statusColor, borderColor: statusColor }}>{statusText}</span>
          <span className="label-sm" style={{ display: "block", margin: 0 }}>{lunas ? "Total Pembayaran" : "Total Tagihan"}</span>
          <div className="mono" style={{ marginTop: 6, fontWeight: 700, letterSpacing: "-1px", color: "var(--color-txt)", fontSize: total === 0 ? "var(--fs-xl)" : "var(--fs-2xl)", lineHeight: 1.1 }}>
            {total === 0 ? "Rp 0 (Pelanggan Baru)" : formatRp(total)}
          </div>
        </div>
        <div className="ticket-bot">
          <div className="kv"><span>Pelanggan</span><b>{nama}</b></div>
          <div className="kv"><span>Bulan</span><b>{bulanLabel}</b></div>
          {isRata ? (
            <div className="kv"><span>Jenis</span><b>Iuran rata</b></div>
          ) : (
            <>
              <div className="kv"><span>Meter</span><b className="mono">{meterAwal} → {meterAkhir}</b></div>
              <div className="kv"><span>Pakai</span><b className="mono">{formatM3(pemakaian)}</b></div>
            </>
          )}
          <div className="kv"><span>Status</span><b style={{ color: statusColor }}>{statusText}</b></div>
        </div>
      </div>

      <button className="btn-primary" onClick={onReset}>
        <User size={16} /> Entry Pelanggan Berikutnya
      </button>
      <button className="btn-secondary" onClick={() => router.push("/dashboard")}>
        <Home size={16} /> Ke Beranda
      </button>
    </div>
  );
}
