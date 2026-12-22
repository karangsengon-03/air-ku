"use client";
import type { CSSProperties } from "react";
import { CheckCircle2, Share2, Download } from "lucide-react";
import { formatRp, formatM3, formatTanggal, getStatusTampil, type FasePeriode } from "@/lib/helpers";
import { Tagihan } from "@/types";
import Avatar from "@/components/ui/Avatar";
import TierPill from "@/components/ui/TierPill";

interface TagihanCardProps {
  tagihan: Tagihan;
  /** Fase periode tagihan bulan kartu ini dilihat dari hari ini (getFasePeriodeTagihan) — menentukan pil sesuai matriks status v1.8.0. */
  fase: FasePeriode;
  onShare?: (t: Tagihan) => void;
  onDownload?: (t: Tagihan) => void;
  onTandaiLunas?: (t: Tagihan) => void; // hanya untuk status Ditagih
}

// Panel rincian bertepi lembut (padanan .mt di prototipe)
const INSET: CSSProperties = { marginTop: 12, padding: "11px 14px", borderRadius: 16, background: "var(--color-bg)" };
const CAPTION: CSSProperties = { marginTop: 0 };
const VALUE: CSSProperties = { fontSize: "var(--fs-sm)", fontWeight: 600, color: "var(--color-txt)" };

export default function TagihanCard({ tagihan: t, fase, onShare, onDownload, onTandaiLunas }: TagihanCardProps) {
  const isVirtual = !!(t as Tagihan & { _virtual?: boolean })._virtual || t.catatan === "belum-dientry";
  // Pil dari matriks status (getStatusTampil): dokumen nyata → Lunas / Ditagih / Menunggak;
  // tagihan virtual (tanpa dokumen) → Belum Masuk Periode / Perlu Dientry / Menunggak + penanda.
  const status = getStatusTampil(t.status, !isVirtual, fase);
  const tier = status.tier;
  const isIuranRata = t.meterAwal === 0 && t.meterAkhir === 0;
  // Tombol untuk semua tagihan NYATA yang belum bayar (Ditagih maupun Menunggak) — perilaku sama dengan zip.
  const showTandaiLunas = t.status === "belum" && !isVirtual && !!onTandaiLunas;

  return (
    <div className="card" style={{ padding: 14 }}>
      {/* Identitas + status */}
      <div className="row-10" style={{ alignItems: "center" }}>
        <Avatar name={t.memberNama} size={42} />
        <div className="flex-min">
          <div style={{ fontWeight: 700, fontSize: "var(--fs-md)", color: "var(--color-txt)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {t.memberNama}
          </div>
          <div className="label-sm" style={{ marginTop: 1 }}>
            No. {t.memberNomorSambungan} · {t.memberDusun ? `${t.memberDusun} / ` : ""}RT {t.memberRT}
          </div>
        </div>
        {status.penanda ? (
          <div style={{ display: "grid", gap: 4, justifyItems: "end", flexShrink: 0 }}>
            <TierPill tier={status.tier} label={status.label} />
            <span className="label-sm" style={{ marginTop: 0 }}>{status.penanda}</span>
          </div>
        ) : (
          <TierPill tier={status.tier} label={status.label} />
        )}
      </div>

      {isVirtual ? (
        // Belum dientry: belum ada meter; nominal Rp 0 (SPEC v1.8.0 §4.3)
        <div style={{ ...INSET, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span className="label-sm" style={CAPTION}>Belum dientry — catat lewat menu Entry</span>
          <b className="mono" style={{ fontSize: "var(--fs-md)", color: "var(--color-txt3)" }}>{formatRp(t.total)}</b>
        </div>
      ) : (
        <div style={INSET}>
          {/* Meter / pakai / total */}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "8px 18px" }}>
            {isIuranRata ? (
              <div>
                <div className="label-sm" style={CAPTION}>Jenis</div>
                <div style={{ ...VALUE, fontStyle: "italic", color: "var(--color-txt2)" }}>Iuran rata</div>
              </div>
            ) : (
              <>
                <div>
                  <div className="label-sm" style={CAPTION}>Meter</div>
                  <div className="mono" style={VALUE}>{t.meterAwal} → {t.meterAkhir}</div>
                </div>
                <div>
                  <div className="label-sm" style={CAPTION}>Pakai</div>
                  <div className="mono" style={VALUE}>{formatM3(t.pemakaian)}</div>
                </div>
              </>
            )}
            <div style={{ marginLeft: "auto", textAlign: "right" }}>
              <div className="label-sm" style={CAPTION}>Total</div>
              <div className="mono" style={{ fontSize: "var(--fs-lg)", fontWeight: 800, color: "var(--color-primary-text)" }}>
                {formatRp(t.total)}
              </div>
            </div>
          </div>

          {/* Tanggal entry / bayar */}
          <div style={{
            display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "2px 12px",
            marginTop: 10, paddingTop: 8, borderTop: "1px dashed var(--color-border)",
            fontSize: "var(--fs-sm)", color: "var(--color-txt3)",
          }}>
            <span>Entry: {formatTanggal(t.tanggalEntry)}</span>
            {tier === "lunas" && Boolean(t.tanggalBayar) && <span>Bayar: {formatTanggal(t.tanggalBayar)}</span>}
          </div>
        </div>
      )}

      {/* Tandai Lunas — hanya untuk tagihan nyata yang belum bayar (sudah dientry) */}
      {showTandaiLunas && (
        <button className="btn-success btn-sm" style={{ marginTop: 12 }} onClick={() => onTandaiLunas!(t)}>
          <CheckCircle2 size={16} /> Tandai Lunas — Warga Sudah Bayar
        </button>
      )}

      {/* Aksi — hanya tampil untuk tagihan nyata (bukan virtual) */}
      {(onShare || onDownload) && (
        <div style={{ display: "grid", gridTemplateColumns: onShare && onDownload ? "1fr 1fr" : "1fr", gap: 8, marginTop: showTandaiLunas ? 8 : 12 }}>
          {onShare && (
            <button className="btn-secondary btn-sm" onClick={() => onShare(t)}>
              <Share2 size={15} /> Bagikan WA
            </button>
          )}
          {onDownload && (
            <button className="btn-secondary btn-sm" onClick={() => onDownload(t)}>
              <Download size={15} /> Unduh PDF
            </button>
          )}
        </div>
      )}
    </div>
  );
}
