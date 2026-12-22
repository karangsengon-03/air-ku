"use client";
// #16a — Sub-komponen kartu grup tunggakan per pelanggan
import { useState } from "react";
import { ChevronDown, ChevronUp, CheckCircle2, Share2 } from "lucide-react";
import { formatRp, formatM3, formatTanggal, getBulanTahunAktif, getFasePeriodeTagihan, getStatusTampil } from "@/lib/helpers";
import { MONTHS } from "@/lib/constants";
import { Tagihan } from "@/types";
import Avatar from "@/components/ui/Avatar";
import TierPill from "@/components/ui/TierPill";
import { kelompokPerTahun } from "./TunggakanRekapTahunan";
import { isTagihanVirtual } from "./lunasSemua";

// ─── Shared Types (di-export agar bisa dipakai TunggakanView) ────────────────
export interface TunggakanGroup {
  memberId: string;
  memberNama: string;
  memberNomorSambungan: string;
  memberDusun: string;
  memberRT: string;
  tagihan: Tagihan[];
  totalTunggakan: number;
  jumlahBulan: number;
}

export function groupTunggakan(list: Tagihan[], memberMap?: Map<string, string>): TunggakanGroup[] {
  const map = new Map<string, TunggakanGroup>();

  for (const t of list) {
    if (!map.has(t.memberId)) {
      // Fallback nama dari memberMap jika memberNama kosong
      const nama = t.memberNama || memberMap?.get(t.memberId) || "(Tanpa Nama)";
      map.set(t.memberId, {
        memberId: t.memberId,
        memberNama: nama,
        memberNomorSambungan: t.memberNomorSambungan,
        memberDusun: t.memberDusun,
        memberRT: t.memberRT,
        tagihan: [],
        totalTunggakan: 0,
        jumlahBulan: 0,
      });
    }
    const g = map.get(t.memberId)!;
    g.tagihan.push(t);
    g.totalTunggakan += t.total;
    g.jumlahBulan += 1;
  }

  for (const g of map.values()) {
    g.tagihan.sort((a, b) => {
      if (a.tahun !== b.tahun) return a.tahun - b.tahun;
      return a.bulan - b.bulan;
    });
  }

  return Array.from(map.values()).sort((a, b) => b.totalTunggakan - a.totalTunggakan);
}

// ─── Component ───────────────────────────────────────────────────────────
interface TunggakanGroupCardProps {
  group: TunggakanGroup;
  isLocked: boolean;
  onTandaiLunas: (t: Tagihan) => void;
  /** v1.8.0 Tahap 2: SATU dialog + eksekusi berurutan untuk semua dokumen nyata pelanggan ini (SPEC §6). */
  onTandaiSemuaLunas: (group: TunggakanGroup) => void;
  /** Sedang ada proses "Tandai Semua Lunas" → tombol aksi dinonaktifkan (cegah tekan ganda). */
  sibuk?: boolean;
  onShare?: (t: Tagihan) => void;
}

export default function TunggakanGroupCard({
  group,
  isLocked,
  onTandaiLunas,
  onTandaiSemuaLunas,
  sibuk = false,
  onShare,
}: TunggakanGroupCardProps) {
  const [expanded, setExpanded] = useState(false);

  // Tampilan: tunggakan pelanggan dikelompokkan per tahun + subtotal (rekap tahunan).
  const perTahun = kelompokPerTahun(group.tagihan);
  // Bulan tanpa dokumen (turunan UI) = "Perlu Dientry": nominal Rp 0, tidak menambah total (SPEC §4.5).
  const dokumenNyata = group.tagihan.filter((t) => !isTagihanVirtual(t));
  const totalNyata = dokumenNyata.reduce((jumlah, t) => jumlah + t.total, 0);
  const jumlahPerluDientry = group.tagihan.length - dokumenNyata.length;
  const semuaPerluDientry = dokumenNyata.length === 0;
  // Pil per bulan memakai matriks status (getStatusTampil) terhadap hari ini — satu sumber dengan halaman lain.
  const { bulan: bulanSekarang, tahun: tahunSekarang } = getBulanTahunAktif();

  return (
    <div className="card">
      {/* Header grup */}
      <button type="button" className="list-row" style={{ flexWrap: "wrap", rowGap: 4 }} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <Avatar name={group.memberNama} size={42} />
        <div className="flex-min">
          <div style={{ fontWeight: 700, fontSize: "var(--fs-md)", color: "var(--color-txt)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {group.memberNama}
          </div>
          <div className="label-sm" style={{ marginTop: 1 }}>
            No. {group.memberNomorSambungan} ·{" "}
            {group.memberDusun ? `${group.memberDusun} / ` : ""}RT {group.memberRT}
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          {/* Nominal PASTI = jumlah dokumen nyata; nominal 0 tetap tampil "Rp 0" (D11). Bulan tanpa dokumen
              tidak menambah nominal → diberi penanda "Perlu Dientry" (campuran: "belum termasuk N bulan"). */}
          <div className="mono" style={{ fontWeight: 800, fontSize: "var(--fs-md)", color: semuaPerluDientry ? "var(--color-tunggakan)" : "var(--color-belum)" }}>
            {formatRp(group.totalTunggakan)}
          </div>
          <div className="label-sm">{group.jumlahBulan} bln tunggak</div>
          {semuaPerluDientry && (
            <div className="label-sm" style={{ color: "var(--color-warn-text)" }}>Perlu Dientry</div>
          )}
        </div>
        {expanded
          ? <ChevronUp size={18} aria-hidden="true" style={{ color: "var(--color-txt3)", flexShrink: 0 }} />
          : <ChevronDown size={18} aria-hidden="true" style={{ color: "var(--color-txt3)", flexShrink: 0 }} />
        }
        {/* Campuran (sebagian bulan tanpa dokumen): kalimat panjang → baris penuh di bawah nama, bukan di kolom kanan sempit */}
        {jumlahPerluDientry > 0 && !semuaPerluDientry && (
          <div className="label-sm" style={{ flexBasis: "100%", paddingLeft: 54, marginTop: 0, color: "var(--color-warn-text)" }}>
            belum termasuk {jumlahPerluDientry} bulan Perlu Dientry
          </div>
        )}
      </button>

      {/* Detail per tahun → per tagihan */}
      {expanded && (
        <div style={{ borderTop: "1px solid var(--color-border)" }}>
          {perTahun.map((py) => (
            <div key={py.tahun}>
              <div className="yr-head">
                <b>{py.tahun}</b>
                <span className="label-sm">
                  {py.jumlahBulan} bln · <b className="mono" style={{ color: "var(--color-txt)" }}>{formatRp(py.subtotal)}</b>
                  {py.jumlahBelumDientry > 0 && ` · ${py.jumlahBelumDientry} Perlu Dientry`}
                </span>
              </div>
              {py.tagihan.map((t) => {
                const virtual = isTagihanVirtual(t);
                const status = getStatusTampil(t.status, !virtual, getFasePeriodeTagihan(t.bulan, t.tahun, bulanSekarang, tahunSekarang));
                return (
                <div key={t.id} className="tg-row">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                    <div className="flex-min">
                      <div style={{ fontWeight: 700, fontSize: "var(--fs-sm)", color: "var(--color-txt)" }}>
                        {MONTHS[t.bulan - 1]} {t.tahun}
                      </div>
                      {!virtual && <div className="label-sm">Entry: {formatTanggal(t.tanggalEntry)}</div>}
                    </div>
                    {/* Nominal + pil sesuai matriks (tanpa dokumen → Menunggak + penanda "Perlu Dientry", Rp 0) */}
                    <div style={{ display: "grid", gap: 4, justifyItems: "end", flexShrink: 0 }}>
                      <div className="mono" style={{ fontWeight: 800, fontSize: "var(--fs-md)", color: virtual ? "var(--color-txt3)" : "var(--color-txt)" }}>
                        {formatRp(t.total)}
                      </div>
                      <TierPill tier={status.tier} label={status.label} />
                      {status.penanda && <span className="label-sm" style={{ marginTop: 0 }}>{status.penanda}</span>}
                    </div>
                  </div>

                  {!virtual && (
                    <div className="label-sm" style={{ display: "flex", gap: 14, margin: "8px 0 10px" }}>
                      <span>Meter: <span className="mono">{t.meterAwal} → {t.meterAkhir}</span></span>
                      <span>Pakai: <span className="mono" style={{ fontWeight: 700 }}>{formatM3(t.pemakaian)}</span></span>
                    </div>
                  )}
                  {virtual && (
                    <div className="label-sm" style={{ margin: "8px 0 10px", color: "var(--color-warn-text)" }}>
                      Belum dicatat — lakukan entry via menu Entry
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 8 }}>
                    {!isLocked && (
                      <button type="button" disabled={sibuk} onClick={() => onTandaiLunas(t)} className="btn-success btn-sm" style={{ flex: 1 }}>
                        <CheckCircle2 size={15} aria-hidden="true" /> Tandai Lunas
                      </button>
                    )}
                    {onShare && (
                      <button
                        type="button"
                        onClick={() => onShare(t)}
                        className="btn-secondary btn-sm"
                        style={{ width: 52, padding: 0 }}
                        title="Kirim ke WA"
                        aria-label={`Kirim ${MONTHS[t.bulan - 1]} ${t.tahun} ke WA`}
                      >
                        <Share2 size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          ))}

          {/* Tandai SEMUA lunas — SATU dialog (SPEC §6). Hanya dokumen nyata (≥ 2) yang dilunasi; bulan tanpa
              dokumen tidak ikut. Sebelumnya forEach(onTandaiLunas) menimpa dialog satu sama lain (bug). */}
          {!isLocked && dokumenNyata.length >= 2 && (
            <div style={{ padding: 12, borderTop: "1px solid var(--color-border)" }}>
              <button
                type="button"
                disabled={sibuk}
                onClick={() => onTandaiSemuaLunas(group)}
                className="btn-primary btn-warn"
              >
                <CheckCircle2 size={16} aria-hidden="true" /> Tandai Semua Lunas ({formatRp(totalNyata)})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
