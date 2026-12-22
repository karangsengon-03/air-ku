"use client";
import { Pencil, Trash2 } from "lucide-react";
import { Member, MemberStatus } from "@/types";
import { formatTanggal } from "@/lib/helpers";
import Avatar from "@/components/ui/Avatar";

export const STATUS_LABEL: Record<MemberStatus, string> = {
  aktif: "Aktif", nonaktif: "Non-Aktif", pindah: "Pindah",
};
// Teks pill memakai token kontras-aman (ok/warn-text) agar terbaca di mode terang & gelap;
// latar = tint semantik rgba dari token baru.
export const STATUS_COLOR: Record<MemberStatus, string> = {
  aktif: "var(--color-ok-text)", nonaktif: "var(--color-txt3)", pindah: "var(--color-warn-text)",
};
export const STATUS_BG: Record<MemberStatus, string> = {
  aktif: "var(--tint-ok)", nonaktif: "var(--tint-slate)", pindah: "var(--tint-warn)",
};

// Pill status pelanggan (titik-warna), gaya sama dengan TierPill. Hanya tampilan.
export function MemberStatusPill({ status }: { status: MemberStatus }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap", flexShrink: 0,
      borderRadius: "var(--radius-pill)", padding: "4px 10px", fontSize: "var(--fs-sm)", fontWeight: 700,
      background: STATUS_BG[status], color: STATUS_COLOR[status],
    }}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: "currentColor" }} />
      {STATUS_LABEL[status]}
    </span>
  );
}

interface MemberCardProps {
  member: Member;
  isAdmin: boolean;
  isViewer?: boolean;
  onDetail: (m: Member) => void;
  onEdit: (m: Member) => void;
  onDelete: (m: Member) => void;
}

export default function MemberCard({ member: m, isAdmin, isViewer, onDetail, onEdit, onDelete }: MemberCardProps) {
  return (
    <div className="card">
      {/* Baris identitas — ketuk untuk membuka riwayat tagihan */}
      <button type="button" className="list-row" onClick={() => onDetail(m)} aria-label={`Lihat riwayat tagihan ${m.nama}`}>
        <Avatar name={m.nama} size={42} />
        <div className="flex-min">
          <div style={{ fontWeight: 700, fontSize: "var(--fs-md)", color: "var(--color-txt)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {m.nama}
          </div>
          <div className="label-sm" style={{ marginTop: 1 }}>
            No. {m.nomorSambungan}{m.dusun ? ` · ${m.dusun}` : ""}{m.rt ? ` · RT ${m.rt}` : ""}
          </div>
          {m.alamat && (
            <div className="label-sm" style={{ marginTop: 2, lineHeight: 1.4 }}>{m.alamat}</div>
          )}
          <div className="label-sm" style={{ marginTop: 2 }}>
            {m.status === "aktif"
              ? `Terdaftar sejak ${formatTanggal(m.tanggalTerdaftar ?? m.createdAt)}`
              : `${STATUS_LABEL[m.status]} sejak ${formatTanggal(m.tanggalNonaktif)}`}
          </div>
        </div>
        <MemberStatusPill status={m.status} />
      </button>

      {isAdmin && !isViewer && (
        <div className="mem-actions">
          <button type="button" className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => onEdit(m)}>
            <Pencil size={15} aria-hidden="true" />Ubah
          </button>
          <button type="button" className="btn-danger-outline btn-sm" style={{ width: 52, padding: 0 }} onClick={() => onDelete(m)} aria-label={`Hapus pelanggan ${m.nama}`}>
            <Trash2 size={17} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
