"use client";
import { AlertTriangle, CheckCircle2, Clock, Trash2 } from "lucide-react";
import { formatRp, formatM3 } from "@/lib/helpers";
import { Tagihan } from "@/types";
import Banner from "@/components/ui/Banner";
import { adalahIuranRata } from "@/lib/tagihan";

interface EntryAlreadyPaidProps {
  sudahAda: Tagihan;
  isAdmin: boolean;
  /** Admin atau penagih. */
  isStaff: boolean;
  /** Bulan tagihan ini sudah lewat batas bayar (tampilan saja). */
  menunggak: boolean;
  onHapus: (t: Tagihan) => void;
  onTandaiLunas: (t: Tagihan) => void;
  onReset: () => void;
}

export default function EntryAlreadyPaid({
  sudahAda,
  isAdmin,
  isStaff,
  menunggak,
  onHapus,
  onTandaiLunas,
  onReset,
}: EntryAlreadyPaidProps) {
  const tanggalEntry =
    (sudahAda.tanggalEntry as unknown as { seconds: number })?.seconds * 1000 || 0;
  const isDitagih = sudahAda.status === "belum";
  const lewatBatas = isDitagih && menunggak;
  const isIuranRata = adalahIuranRata(sudahAda);

  return (
    <div className="col-12">
      <Banner tone={lewatBatas ? "danger" : isDitagih ? "warn" : "ok"} icon={lewatBatas ? AlertTriangle : isDitagih ? Clock : CheckCircle2}>
        <strong>{lewatBatas ? "Menunggak — Belum Bayar" : isDitagih ? "Sudah Ditagih — Belum Bayar" : "Sudah Lunas"}</strong>
      </Banner>

      <div className="card" style={{ padding: "6px 16px" }}>
        {isIuranRata ? (
          <div className="kv"><span>Jenis</span><b>Iuran rata</b></div>
        ) : (
          <>
            <div className="kv"><span>Meter</span><b className="mono">{sudahAda.meterAwal} → {sudahAda.meterAkhir}</b></div>
            <div className="kv"><span>Pakai</span><b className="mono">{formatM3(sudahAda.pemakaian)}</b></div>
          </>
        )}
        <div className="kv"><span>Entry</span><b>{new Date(tanggalEntry).toLocaleDateString("id-ID")}</b></div>
        {sudahAda.catatan && <div className="kv"><span>Catatan</span><b style={{ fontWeight: 600 }}>{sudahAda.catatan}</b></div>}
        <div className="kv tot">
          <span>Total</span>
          <b className="mono" style={{ color: lewatBatas ? "var(--color-belum)" : isDitagih ? "var(--color-tunggakan)" : "var(--color-lunas)" }}>{formatRp(sudahAda.total)}</b>
        </div>
      </div>

      {/* Tombol Tandai Lunas — status Ditagih, admin atau penagih */}
      {isDitagih && isStaff && (
        <button className="btn-success" onClick={() => onTandaiLunas(sudahAda)}>
          <CheckCircle2 size={16} /> Tandai Lunas — Warga Sudah Bayar
        </button>
      )}

      <div style={{ display: "grid", gridTemplateColumns: isAdmin ? "1fr 1fr" : "1fr", gap: 8 }}>
        {isAdmin && (
          <button className="btn-danger-outline btn-sm" onClick={() => onHapus(sudahAda)}>
            <Trash2 size={15} /> Hapus Entry
          </button>
        )}
        <button className="btn-secondary btn-sm" onClick={onReset}>
          Pelanggan Lain
        </button>
      </div>
    </div>
  );
}
