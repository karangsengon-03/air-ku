import { STATUS_TIER_LABEL, type StatusTier } from "@/lib/helpers";

// Pill status 3 tier dengan titik warna, gaya sama dengan .badge-lunas/.badge-belum
// di globals.css. Teks memakai STATUS_TIER_LABEL (helpers.ts) apa adanya. Warna
// didefinisikan lokal dari token baru (design-tokens.ts) karena STATUS_TIER_COLOR/BG
// di helpers.ts masih memegang warna lama pra-redesain dan masih dipakai RekapTable
// (belum digarap) — jadi helpers.ts tidak disentuh agar tampilan file lain tidak
// berubah diam-diam.
// v1.8.0: tier tampilan = 3 tier status + "netral" (slate) untuk "Belum Periode"
// (pelanggan tanpa dokumen sebelum periode tagihan dimulai). Tier lama tidak berubah.
type TierPillTier = StatusTier | "netral";
const TIER_COLOR: Record<TierPillTier, string> = {
  lunas: "var(--color-lunas)",
  ditagih: "var(--color-tunggakan)",
  menunggak: "var(--color-belum)",
  netral: "var(--color-txt2)",
};
const TIER_BG: Record<TierPillTier, string> = {
  lunas: "rgba(18,185,129,.14)",
  ditagih: "rgba(245,158,11,.14)",
  menunggak: "rgba(240,80,110,.13)",
  netral: "rgba(100,116,139,.15)",
};
const NETRAL_LABEL = "Belum Periode";

// `label` opsional: mengganti teks bawaan tanpa mengubah warna tier (dipakai riwayat Detail
// Pelanggan untuk menulis "Belum" pada tagihan berjalan yang belum lewat batas).
export default function TierPill({ tier, label }: { tier: TierPillTier; label?: string }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap", flexShrink: 0,
      borderRadius: 20, padding: "4px 10px", fontSize: 13, fontWeight: 700,
      background: TIER_BG[tier], color: TIER_COLOR[tier],
    }}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: "currentColor" }} />
      {label ?? (tier === "netral" ? NETRAL_LABEL : STATUS_TIER_LABEL[tier])}
    </span>
  );
}
