"use client";
import { formatRp, formatM3, getStatusTagihan, getStatusTampil } from "@/lib/helpers";
import { RekapRow } from "@/types";
import TierPill from "@/components/ui/TierPill";

interface RekapTableProps {
  rows: RekapRow[];
  totalM3: number;
  totalTerkumpul: number;
  totalTagihan: number;
  jumlahLunas: number;
  jumlahBelum: number;
  jumlahDitagih: number;
  jumlahMenunggak: number;
  jumlahPerluDientry: number;
  jumlahBelumPeriode: number;
}

// Daftar baris rekap (gaya prototipe: baris daftar, bukan tabel lebar) — isi kolom sama dengan zip:
// No · Nama · Nomor · Dusun/RT · Pakai · Tagihan · Status, plus baris total.
export default function RekapTable({
  rows, totalM3, totalTerkumpul, totalTagihan, jumlahLunas, jumlahBelum, jumlahDitagih, jumlahMenunggak, jumlahPerluDientry, jumlahBelumPeriode,
}: RekapTableProps) {
  return (
    <div className="card">
      {rows.map((row, idx) => {
        const tampil = row.tanpaDokumen ? getStatusTampil("belum", false, row.fase ?? "periode") : null;
        return (
          <div key={`${row.nomorSambungan}-${idx}`} className="rk-row">
            <span className="mono" style={{ width: 22, color: "var(--color-txt3)", fontSize: "var(--fs-xs)", flexShrink: 0 }}>{idx + 1}</span>
            <div className="flex-min">
              <div style={{ fontWeight: 700, fontSize: "var(--fs-sm)", color: "var(--color-txt)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{row.nama}</div>
              <div className="label-sm" style={{ marginTop: 1 }}>
                {row.nomorSambungan} · {row.dusun ? `${row.dusun} / ` : ""}RT {row.rt} · <span className="mono">{formatM3(row.pemakaian)}</span>
              </div>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
              <b className="mono" style={{ fontSize: "var(--fs-sm)", color: "var(--color-txt)" }}>
                {row.total > 0 ? formatRp(row.total) : <span style={{ color: "var(--color-txt3)" }}>—</span>}
              </b>
              {tampil ? (
                <TierPill tier={tampil.tier} label={tampil.label} />
              ) : (
                <TierPill tier={getStatusTagihan(row.status, row.menunggak)} />
              )}
            </div>
          </div>
        );
      })}

      {/* Total */}
      <div className="rk-row" style={{ background: "var(--color-bg)", alignItems: "flex-start" }}>
        <div className="flex-min">
          <b style={{ fontSize: "var(--fs-sm)", color: "var(--color-txt2)" }}>Total ({rows.length} pelanggan)</b>
          <div className="label-sm mono" style={{ marginTop: 2 }}>{formatM3(totalM3)}</div>
          <div className="label-sm" style={{ marginTop: 4, lineHeight: 1.5 }}>
            <span style={{ color: "var(--color-ok-text)", fontWeight: 700 }}>{jumlahLunas} Lunas</span>
            {jumlahDitagih > 0 && <span style={{ color: "var(--color-warn-text)", fontWeight: 700 }}> · {jumlahDitagih} Ditagih</span>}
            {jumlahMenunggak > 0 && <span style={{ color: "var(--color-belum)", fontWeight: 700 }}> · {jumlahMenunggak} Menunggak</span>}
            {jumlahPerluDientry > 0 && <span style={{ color: "var(--color-warn-text)", fontWeight: 700 }}> · {jumlahPerluDientry} Perlu Dientry</span>}
            {jumlahBelumPeriode > 0 && <span style={{ color: "var(--color-txt3)", fontWeight: 700 }}> · {jumlahBelumPeriode} Belum Periode</span>}
            {jumlahBelum > 0 && <div>{jumlahBelum} belum dibayar</div>}
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <b className="mono" style={{ fontSize: "var(--fs-md)", color: "var(--color-primary-text)" }}>{formatRp(totalTerkumpul)}</b>
          <div className="label-sm mono">/ {formatRp(totalTagihan)}</div>
        </div>
      </div>
    </div>
  );
}
