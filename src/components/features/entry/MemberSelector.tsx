"use client";
import { User } from "lucide-react";
import { getStatusTampil, type FasePeriode } from "@/lib/helpers";
import { Member, Tagihan } from "@/types";
import Avatar from "@/components/ui/Avatar";
import TierPill from "@/components/ui/TierPill";
import SearchField from "@/components/ui/SearchField";
import EmptyState from "@/components/ui/EmptyState";

interface MemberSelectorProps {
  search: string;
  onSearchChange: (v: string) => void;
  members: Member[];
  tagihan: Tagihan[];
  bulanLabel: string;
  /** Fase periode tagihan bulan yang dibuka, dari hari ini (tampilan saja; matriks status v1.8.0). */
  fase: FasePeriode;
  onSelect: (m: Member) => void;
}

export default function MemberSelector({
  search, onSearchChange, members, tagihan, bulanLabel, fase, onSelect,
}: MemberSelectorProps) {
  const filtered = members.filter((m) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      m.nama.toLowerCase().includes(q) ||
      m.nomorSambungan.toLowerCase().includes(q) ||
      m.dusun.toLowerCase().includes(q) ||
      m.rt.toLowerCase().includes(q)
    );
  });

  return (
    <div className="col-12">
      <p className="label-sm" style={{ margin: 0 }}>
        Pilih pelanggan untuk <strong>{bulanLabel}</strong>
      </p>

      <SearchField value={search} onChange={onSearchChange} placeholder="Cari nama, nomor, dusun, RT..." />

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<User size={34} />}
            title={members.length === 0 ? "Belum ada pelanggan. Tambah di menu Pelanggan." : "Tidak ada yang cocok."}
          />
        </div>
      ) : (
        <div className="card" style={{ overflow: "hidden" }}>
          {filtered.map((m) => {
            const t = tagihan.find((t) => t.memberId === m.id);
            // Pil dari matriks status: dokumen nyata → Lunas/Ditagih/Menunggak; tanpa dokumen →
            // Belum Masuk Periode / Perlu Dientry / Menunggak + penanda. Memilih pelanggan tetap
            // boleh kapan pun (entry lebih awal tidak diblokir).
            const status = getStatusTampil(t ? t.status : "belum", !!t, fase);
            return (
              <button key={m.id} type="button" className="list-row" onClick={() => onSelect(m)}>
                <Avatar name={m.nama} size={40} />
                <span className="flex-min">
                  <span style={{ display: "block", fontWeight: 700, fontSize: "var(--fs-md)", color: "var(--color-txt)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {m.nama}
                  </span>
                  <span className="label-sm" style={{ display: "block", marginTop: 1 }}>
                    No. {m.nomorSambungan} · {m.dusun} RT {m.rt}
                  </span>
                </span>
                {status.penanda ? (
                  <span style={{ display: "grid", gap: 4, justifyItems: "end", flexShrink: 0 }}>
                    <TierPill tier={status.tier} label={status.label} />
                    <span className="label-sm" style={{ marginTop: 0 }}>{status.penanda}</span>
                  </span>
                ) : (
                  <TierPill tier={status.tier} label={status.label} />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
