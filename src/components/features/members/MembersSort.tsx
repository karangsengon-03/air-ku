"use client";
// #16d — Sub-komponen toolbar chip MembersView: chip "Dusun" (membuka sheet saring) + chip "Urut" (membuka sheet urutan).
// Aturan urut (ketuk kunci yang sama = balik arah, kunci baru = naik) tetap di MembersView.toggleSort.
import { useState } from "react";
import { ArrowDown, ArrowUp, SlidersHorizontal } from "lucide-react";
import ModalPortal from "@/components/ui/ModalPortal";

export type SortKey = "nomorSambungan" | "nama" | "dusun" | "rt";

export const SORT_LABELS: Record<SortKey, string> = {
  nomorSambungan: "No. Sambungan",
  nama: "Nama",
  dusun: "Dusun",
  rt: "RT",
};

const SORT_SHORT: Record<SortKey, string> = { nomorSambungan: "No.", nama: "Nama", dusun: "Dusun", rt: "RT" };
const SORT_KEYS: SortKey[] = ["nomorSambungan", "nama", "dusun", "rt"];

interface MembersSortProps {
  sortKey: SortKey;
  sortAsc: boolean;
  showFilter: boolean;
  /** Dusun terpilih ("semua" = tidak menyaring) — hanya untuk label & penanda chip. */
  filterDusun: string;
  /** Chip dusun hanya tampil bila Pengaturan punya daftar dusun (sama seperti panel saring lama). */
  adaDusun: boolean;
  onToggleFilter: () => void;
  onToggleSort: (key: SortKey) => void;
}

export default function MembersSort({
  sortKey,
  sortAsc,
  showFilter,
  filterDusun,
  adaDusun,
  onToggleFilter,
  onToggleSort,
}: MembersSortProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const DirIcon = sortAsc ? ArrowUp : ArrowDown;
  const dusunAktif = filterDusun !== "semua";

  return (
    <>
      <div className="chips" role="group" aria-label="Saring dan urutkan">
        {adaDusun && (
          <button
            type="button"
            className={`chip chip-tool${dusunAktif || showFilter ? " on" : ""}`}
            aria-expanded={showFilter}
            onClick={onToggleFilter}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            {dusunAktif ? filterDusun : "Semua dusun"}
          </button>
        )}
        <button type="button" className="chip chip-tool" aria-haspopup="dialog" onClick={() => setSheetOpen(true)}>
          Urut: {SORT_SHORT[sortKey]}
          <DirIcon size={13} aria-hidden="true" />
        </button>
      </div>

      {sheetOpen && (
        <ModalPortal>
          <div className="bottom-sheet" onClick={() => setSheetOpen(false)}>
            <div
              className="bottom-sheet-content"
              role="dialog"
              aria-modal="true"
              aria-labelledby="sort-sheet-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sheet-grab" aria-hidden="true" />
              <h3 id="sort-sheet-title" style={{ margin: "0 2px 12px", fontSize: "var(--fs-lg)", fontWeight: 800, letterSpacing: "-0.4px", color: "var(--color-txt)" }}>
                Urutkan berdasarkan
              </h3>
              <div className="col-10">
                {SORT_KEYS.map((key) => {
                  const on = sortKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`opt${on ? " on" : ""}`}
                      aria-pressed={on}
                      onClick={() => {
                        onToggleSort(key);
                        if (!on) setSheetOpen(false);
                      }}
                    >
                      <span className="rd" aria-hidden="true" />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <b>{SORT_LABELS[key]}</b>
                        {on && <small>{sortAsc ? "Naik (A–Z)" : "Turun (Z–A)"} · ketuk lagi untuk membalik</small>}
                      </span>
                      {on && <DirIcon size={18} aria-hidden="true" style={{ color: "var(--color-primary-text)" }} />}
                    </button>
                  );
                })}
              </div>
              <button type="button" className="btn-primary" style={{ marginTop: 16 }} onClick={() => setSheetOpen(false)}>
                Selesai
              </button>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}
