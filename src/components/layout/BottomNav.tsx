"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home, Droplets, Users, Plus,
  FolderOpen, TrendingUp, AlertTriangle, Wrench, ScrollText,
  Grid3x3,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useState, useEffect } from "react";

type NavItem = { href: string; icon: typeof Home; label: string; isMore?: boolean };

// Item di sisi kiri FAB dan sisi kanan FAB, untuk admin/penagih (punya akses Entry)
const adminLeftNav: NavItem[] = [
  { href: "/dashboard", icon: Home, label: "Beranda" },
  { href: "/tagihan", icon: Droplets, label: "Tagihan" },
];
const adminRightNav: NavItem[] = [
  { href: "/members", icon: Users, label: "Pelanggan" },
  { href: "/settings", icon: Grid3x3, label: "Lainnya", isMore: true },
];

const adminMoreNav = [
  { href: "/settings", icon: Grid3x3, label: "Pengaturan" },
  { href: "/rekap", icon: FolderOpen, label: "Rekap" },
  { href: "/grafik", icon: TrendingUp, label: "Grafik" },
  { href: "/tunggakan", icon: AlertTriangle, label: "Tunggakan" },
  { href: "/operasional", icon: Wrench, label: "Operasional" },
  { href: "/log", icon: ScrollText, label: "Log Aktivitas" },
];

const penagihLeftNav: NavItem[] = [
  { href: "/dashboard", icon: Home, label: "Beranda" },
  { href: "/tagihan", icon: Droplets, label: "Tagihan" },
];
const penagihRightNav: NavItem[] = [
  { href: "/tunggakan", icon: AlertTriangle, label: "Tunggakan" },
  { href: "/grafik", icon: TrendingUp, label: "Grafik" },
];

// Viewer tidak punya akses Entry — nav rata 5 item tanpa FAB, seperti semula
const viewerNav: NavItem[] = [
  { href: "/dashboard", icon: Home, label: "Beranda" },
  { href: "/tagihan", icon: Droplets, label: "Tagihan" },
  { href: "/members", icon: Users, label: "Pelanggan" },
  { href: "/tunggakan", icon: AlertTriangle, label: "Tunggakan" },
  { href: "/grafik", icon: TrendingUp, label: "Grafik" },
];

// 13px; mengecil sedikit hanya di layar sangat sempit agar 5 label tidak bertabrakan.
const NAV_LABEL = "min(var(--fs-xs), 3.6vw)";

function NavLink({ href, icon: Icon, label, active }: { href: string; icon: typeof Home; label: string; active: boolean }) {
  return (
    <Link href={href} style={{
      flex: 1, alignSelf: "stretch", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      gap: 4, color: active ? "var(--color-primary)" : "var(--color-txt3)",
      textDecoration: "none", paddingBottom: 2, minWidth: 0,
    }}>
      <Icon size={21} strokeWidth={active ? 2.4 : 1.8} />
      <span style={{ fontSize: NAV_LABEL, fontWeight: active ? 700 : 600, lineHeight: 1 }}>{label}</span>
    </Link>
  );
}

export default function BottomNav() {
  const { userRole } = useAppStore();
  const pathname = usePathname();
  const [showMore, setShowMore] = useState(false);
  const isAdmin = userRole?.role === "admin";
  const isPenagih = userRole?.role === "penagih";
  const isViewer = userRole?.role === "viewer";
  const hasEntryAccess = isAdmin || isPenagih;

  const leftNav = isAdmin ? adminLeftNav : penagihLeftNav;
  const rightNav = isAdmin ? adminRightNav : penagihRightNav;
  const activeInMore = isAdmin && adminMoreNav.some((m) => pathname === m.href && m.href !== "/settings")
    || (isAdmin && pathname === "/settings" && false); // /settings sendiri dihitung via rightNav "Lainnya"

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShowMore(false);
  }, [pathname]);

  if (isViewer) {
    return (
      <nav style={{
        position: "fixed", bottom: 0, left: 0, right: 0,
        height: "var(--nav-height)", background: "var(--color-card)",
        borderTop: "1px solid var(--color-border)", display: "flex",
        zIndex: 100, paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}>
        {viewerNav.map((item) => (
          <NavLink key={item.href} {...item} active={pathname === item.href} />
        ))}
      </nav>
    );
  }

  return (
    <>
      {showMore && isAdmin && (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 99 }} onClick={() => setShowMore(false)} />
          <div style={{
            position: "fixed",
            bottom: "calc(var(--nav-height) + 14px)",
            left: 14, right: 14,
            background: "var(--color-card)",
            border: "1px solid var(--color-border)",
            borderRadius: 24,
            zIndex: 100,
            padding: "16px 14px",
            boxShadow: "0 -4px 40px rgba(8,26,58,0.22)",
          }}>
            <div style={{
              fontSize: "var(--fs-sm)", fontWeight: 700, color: "var(--color-txt2)",
              marginBottom: 12, paddingLeft: 4,
            }}>
              Menu Lainnya
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(104px, 1fr))", gap: 8 }}>
              {adminMoreNav.map(({ href, label, icon: Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setShowMore(false)}
                    style={{
                      display: "flex", flexDirection: "column", alignItems: "center",
                      padding: "14px 4px 12px", borderRadius: "var(--radius-sm)", textDecoration: "none",
                      background: active ? "var(--tint-info)" : "var(--color-bg)",
                      border: active ? "1.5px solid var(--color-primary)" : "1px solid var(--color-border)",
                      color: active ? "var(--color-primary)" : "var(--color-txt2)",
                      fontSize: "var(--fs-sm)", fontWeight: 600, textAlign: "center",
                      gap: 6, minHeight: 48,
                    }}
                  >
                    <Icon size={22} strokeWidth={active ? 2.5 : 1.8} />
                    <span style={{ lineHeight: 1.3 }}>{label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </>
      )}

      <nav style={{
        position: "fixed",
        bottom: 0, left: 0, right: 0,
        height: "var(--nav-height)",
        background: "var(--color-card)",
        borderTop: "1px solid var(--color-border)",
        display: "flex",
        alignItems: "center",
        zIndex: 100,
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}>
        {leftNav.map((item) => (
          <NavLink key={item.href} {...item} active={pathname === item.href} />
        ))}

        {hasEntryAccess && (
          <div style={{ flex: 1, display: "flex", justifyContent: "center" }}>
            <Link href="/entry" aria-label="Entry / catat iuran" style={{
              display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
              marginTop: -24, textDecoration: "none",
              color: pathname === "/entry" ? "var(--color-primary)" : "var(--color-txt3)",
            }}>
              <span style={{
                width: 56, height: 56, borderRadius: "50%",
                background: "var(--gradient-fab)", display: "flex",
                alignItems: "center", justifyContent: "center",
                boxShadow: "var(--shadow-fab)", border: "3px solid var(--color-card)",
              }}>
                <Plus size={26} color="white" strokeWidth={2.4} />
              </span>
              <span style={{ fontSize: NAV_LABEL, fontWeight: pathname === "/entry" ? 700 : 600, lineHeight: 1 }}>Entry</span>
            </Link>
          </div>
        )}

        {rightNav.map((item) =>
          item.isMore ? (
            <button
              key={item.href}
              onClick={() => setShowMore((prev) => !prev)}
              aria-label="Menu Lainnya"
              style={{
                flex: 1, alignSelf: "stretch", display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center",
                gap: 4, background: "none", border: "none", cursor: "pointer",
                color: (showMore || activeInMore || pathname === "/settings") ? "var(--color-primary)" : "var(--color-txt3)",
                paddingBottom: 2,
              }}
            >
              <Grid3x3 size={21} strokeWidth={(showMore || pathname === "/settings") ? 2.4 : 1.8} />
              <span style={{ fontSize: NAV_LABEL, fontWeight: (showMore || pathname === "/settings") ? 700 : 600, lineHeight: 1 }}>{item.label}</span>
            </button>
          ) : (
            <NavLink key={item.href} {...item} active={pathname === item.href} />
          )
        )}
      </nav>
    </>
  );
}
