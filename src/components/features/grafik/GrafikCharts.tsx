"use client";
import { formatRp, formatM3 } from "@/lib/helpers";

// ── Custom Tooltip Recharts ────────────────────────────────────────────────────

export function TooltipRp({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="card p-2" style={{ fontSize: "var(--fs-sm)", minWidth: 140 }}>
      <div className="font-bold mb-1" style={{ color: "var(--color-txt)" }}>{label}</div>
      {payload.map((p) => (
        <div key={p.name} style={{ color: p.color }}>
          {p.name}: <span className="font-semibold">{formatRp(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

export function TooltipM3({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="card p-2" style={{ fontSize: "var(--fs-sm)", minWidth: 120 }}>
      <div className="font-bold mb-1" style={{ color: "var(--color-txt)" }}>{label}</div>
      {payload.map((p) => (
        <div key={p.name} style={{ color: p.color }}>
          {p.name}: <span className="font-semibold">{formatM3(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

// ── v1.8.2: "Tampilkan semua angka" (selaras prototipe) ─────────────────────────────────────────────────────
// Murni tampilan: angka ditaruh di atas titik/batang. Tidak menyentuh data, query, atau perhitungan.
export function formatAngkaSingkat(v: number): string {
  if (!Number.isFinite(v)) return "";
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(".", ",")}jt`;
  if (v >= 1000) return `${Math.round(v / 1000)}rb`;
  return String(v);
}

export function BarisAngka({ aktif, onToggle }: { aktif: boolean; onToggle: () => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 10 }}>
      <small style={{ fontSize: "var(--fs-sm)", lineHeight: 1.4, color: "var(--color-txt3)" }}>
        Ketuk titik atau batang untuk lihat angkanya
      </small>
      <button type="button" className={`chip${aktif ? " on" : ""}`} aria-pressed={aktif} onClick={onToggle}>
        {aktif ? "Sembunyikan" : "Tampilkan semua"}
      </button>
    </div>
  );
}

// ── SectionHeader ─────────────────────────────────────────────────────────────
export function SectionHeader({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2 mb-3" style={{ gap: 8, marginBottom: 12 }}>
      <div style={{ color: "var(--color-primary-text)", display: "flex" }}>{icon}</div>
      <span style={{ fontWeight: 800, fontSize: "var(--fs-sm)", color: "var(--color-txt)", letterSpacing: "-0.2px" }}>{title}</span>
    </div>
  );
}

// ── TopPelangganList ───────────────────────────────────────────────────────────
interface TopPelanggan {
  nama: string;
  nomorSambungan: string;
  pemakaian: number;
}

export function TopPelangganList({ data }: { data: TopPelanggan[] }) {
  if (data.length === 0) return null;
  const maxM3 = data[0].pemakaian || 1;
  return (
    <div className="flex flex-col gap-4" style={{ gap: 16 }}>
      {data.map((p, idx) => {
        const pct = (p.pemakaian / maxM3) * 100;
        return (
          <div key={p.nomorSambungan} className="flex items-center gap-3" style={{ gap: 12 }}>
            {/* Lencana peringkat — juara 1 emas */}
            <span
              aria-hidden="true"
              style={{
                width: 24, height: 24, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center",
                fontSize: "var(--fs-xs)", fontWeight: 800,
                background: idx === 0 ? "linear-gradient(135deg,#F59E0B,#F97316)" : "var(--color-bg)",
                color: idx === 0 ? "#fff" : "var(--color-txt3)",
              }}
            >
              {idx + 1}
            </span>
            <div className="flex-min">
              <div className="truncate" style={{ fontWeight: 700, fontSize: "var(--fs-sm)", color: "var(--color-txt)" }}>
                {p.nama}
              </div>
              <div style={{ height: 6, background: "var(--color-border)", borderRadius: 3, marginTop: 4, overflow: "hidden" }}>
                <div style={{
                  height: "100%", width: `${pct}%`,
                  background: idx === 0 ? "var(--color-gold, #F59E0B)" : "var(--color-accent)",
                  borderRadius: 3, transition: "width 0.5s ease",
                }} />
              </div>
            </div>
            <div className="mono" style={{ fontWeight: 700, fontSize: "var(--fs-sm)", color: "var(--color-txt2)", flexShrink: 0 }}>
              {formatM3(p.pemakaian)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
