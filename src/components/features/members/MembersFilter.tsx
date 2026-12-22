"use client";
// #16d — Sub-komponen sheet saring dusun MembersView. Filter status kini chip di halaman utama
// (FilterChips di MembersView); state & aturan penyaringan tetap milik MembersView.
import ModalPortal from "@/components/ui/ModalPortal";

interface MembersFilterProps {
  filterDusun: string;
  dusunList: string[];
  activeFilterCount: number;
  onDusunChange: (d: string) => void;
  onReset: () => void;
  onClose: () => void;
}

export default function MembersFilter({
  filterDusun,
  dusunList,
  activeFilterCount,
  onDusunChange,
  onReset,
  onClose,
}: MembersFilterProps) {
  return (
    <ModalPortal>
      <div className="bottom-sheet" onClick={onClose}>
        <div
          className="bottom-sheet-content"
          role="dialog"
          aria-modal="true"
          aria-labelledby="filter-sheet-title"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sheet-grab" aria-hidden="true" />
          <h3 id="filter-sheet-title" style={{ margin: "0 2px 12px", fontSize: "var(--fs-lg)", fontWeight: 800, letterSpacing: "-0.4px", color: "var(--color-txt)" }}>
            Saring dusun
          </h3>

          <div className="section-label">Dusun</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {["semua", ...dusunList].map((d) => (
              <button
                key={d}
                type="button"
                className={`chip${filterDusun === d ? " on" : ""}`}
                aria-pressed={filterDusun === d}
                onClick={() => onDusunChange(d)}
              >
                {d === "semua" ? "Semua Dusun" : d}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
            {activeFilterCount > 0 && (
              <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={onReset}>
                Reset semua filter
              </button>
            )}
            <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={onClose}>
              Terapkan
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
