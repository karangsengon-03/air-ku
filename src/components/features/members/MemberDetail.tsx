"use client";
import { MapPin, Receipt } from "lucide-react";
import { Member, Tagihan } from "@/types";
import { formatRp, formatTanggal, getBulanTahunAktif, susunRiwayatBulan } from "@/lib/helpers";
import { STATUS_LABEL, MemberStatusPill } from "./MemberCard";
import ModalPortal from "@/components/ui/ModalPortal";
import Avatar from "@/components/ui/Avatar";
import TierPill from "@/components/ui/TierPill";
import EmptyState from "@/components/ui/EmptyState";

const BULAN_LABEL = ["", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

interface MemberDetailProps {
  member: Member;
  riwayat: Tagihan[];
  loading: boolean;
  onClose: () => void;
}

export default function MemberDetail({ member: m, riwayat, loading, onClose }: MemberDetailProps) {
  // Bulan/tahun SUNGGUHAN sekarang — titik acuan fase periode tagihan (sama seperti TagihanView & TunggakanView).
  const { bulan: bulanSekarang, tahun: tahunSekarang } = getBulanTahunAktif();
  // Riwayat per bulan (dokumen nyata + bulan tanpa dokumen) — fungsi murni di helpers.ts, tanpa query baru.
  const baris = susunRiwayatBulan(m, riwayat, bulanSekarang, tahunSekarang);

  return (
    <ModalPortal>
      <div className="bottom-sheet" onClick={onClose}>
        <div
          className="bottom-sheet-content"
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-detail-title"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sheet-grab" aria-hidden="true" />

          {/* Identitas */}
          <div className="row-10" style={{ alignItems: "center", padding: "2px 2px 14px" }}>
            <Avatar name={m.nama} size={48} />
            <div className="flex-min">
              <div id="member-detail-title" style={{ fontWeight: 800, fontSize: "var(--fs-lg)", color: "var(--color-txt)", letterSpacing: "-0.3px" }}>{m.nama}</div>
              <div className="label-sm" style={{ marginTop: 1 }}>
                No. {m.nomorSambungan}{m.dusun ? ` · ${m.dusun}` : ""}{m.rt ? ` · RT ${m.rt}` : ""}
              </div>
            </div>
            <MemberStatusPill status={m.status} />
          </div>

          {/* Ringkasan */}
          <div className="card card-pad" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <div className="label-sm">{m.status === "aktif" ? "Terdaftar sejak" : `${STATUS_LABEL[m.status]} sejak`}</div>
              <div style={{ fontWeight: 800, fontSize: "var(--fs-md)", marginTop: 3, color: "var(--color-txt)" }}>
                {m.status === "aktif" ? formatTanggal(m.tanggalTerdaftar ?? m.createdAt) : formatTanggal(m.tanggalNonaktif)}
              </div>
            </div>
            <div>
              <div className="label-sm">Meter awal pertama</div>
              <div className="mono" style={{ fontWeight: 800, fontSize: "var(--fs-md)", marginTop: 3, color: "var(--color-txt)" }}>
                {m.meterAwalPertama} m³
              </div>
            </div>
          </div>

          {/* Tampilkan tanggal pendaftaran pertama hanya jika berbeda dari tanggalTerdaftar
              saat ini — menandakan pelanggan ini pernah nonaktif lalu diaktifkan kembali */}
          {m.tanggalPendaftaranPertama && m.tanggalTerdaftar &&
            formatTanggal(m.tanggalPendaftaranPertama) !== formatTanggal(m.tanggalTerdaftar) && (
            <div className="label-sm" style={{ margin: "10px 2px 0" }}>
              Pertama kali terdaftar: <b style={{ color: "var(--color-txt)" }}>{formatTanggal(m.tanggalPendaftaranPertama)}</b>
              {" "}<span style={{ fontStyle: "italic" }}>(pernah nonaktif, aktif kembali)</span>
            </div>
          )}

          {m.alamat && (
            <div className="row-10" style={{ alignItems: "flex-start", margin: "12px 2px 0", color: "var(--color-txt2)" }}>
              <MapPin size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <div className="label-sm" style={{ lineHeight: 1.45, color: "var(--color-txt2)" }}>{m.alamat}</div>
            </div>
          )}

          <div style={{ fontWeight: 800, fontSize: "var(--fs-sm)", margin: "18px 2px 10px", color: "var(--color-txt)" }}>Riwayat Tagihan</div>

          {loading ? (
            <div className="label-sm" style={{ textAlign: "center", padding: 24 }}>Memuat…</div>
          ) : baris.length === 0 ? (
            <div className="card">
              <EmptyState icon={<Receipt size={30} />} title="Belum ada tagihan tercatat." />
            </div>
          ) : (
            <div className="card">
              {/* v1.8.0: SEMUA bulan sejak terdaftar sampai bulan berjalan (terbaru di atas). Bulan tanpa dokumen =
                  "Belum dientry · Rp 0". Pil & penanda dari matriks status (getStatusTampil) — sama dengan halaman lain. */}
              {baris.map((r) => (
                <div key={r.kunci} className="list-row" style={{ cursor: "default" }}>
                  <div className="flex-min">
                    <div style={{ fontWeight: 700, fontSize: "var(--fs-sm)", color: "var(--color-txt)" }}>
                      {BULAN_LABEL[r.bulan]} {r.tahun}
                    </div>
                    <div className="label-sm mono" style={{ marginTop: 2 }}>
                      {r.adaDokumen
                        ? `${r.iuranRata ? "Iuran Rata/0 m³" : `${r.pemakaian} m³`} · ${formatRp(r.total)}`
                        : `Belum dientry · ${formatRp(r.total)}`}
                    </div>
                  </div>
                  {r.status.penanda ? (
                    <div style={{ display: "grid", gap: 4, justifyItems: "end", flexShrink: 0 }}>
                      <TierPill tier={r.status.tier} label={r.status.label} />
                      <span className="label-sm" style={{ marginTop: 0 }}>{r.status.penanda}</span>
                    </div>
                  ) : (
                    <TierPill tier={r.status.tier} label={r.status.label} />
                  )}
                </div>
              ))}
            </div>
          )}

          <button type="button" className="btn-secondary" style={{ marginTop: 16, width: "100%" }} onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </ModalPortal>
  );
}
