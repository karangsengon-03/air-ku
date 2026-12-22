import type { ReactNode } from "react";
import { Info, AlertTriangle, CheckCircle2, type LucideIcon } from "lucide-react";

type BannerTone = "info" | "warn" | "danger" | "ok";

const ICON: Record<BannerTone, LucideIcon> = { info: Info, warn: AlertTriangle, danger: AlertTriangle, ok: CheckCircle2 };

// Banner informasi berwarna (gaya prototipe: .bn). Hanya tampilan.
export default function Banner({ tone = "info", icon, children }: { tone?: BannerTone; icon?: LucideIcon; children: ReactNode }) {
  const Icon = icon ?? ICON[tone];
  return (
    <div className={`banner banner-${tone}`} role={tone === "danger" ? "alert" : undefined}>
      <Icon size={17} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
