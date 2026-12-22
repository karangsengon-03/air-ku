"use client";
import { useState } from "react";
import { Sun, Moon, Lock, Unlock, Wifi, WifiOff, ChevronDown, LogOut } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "@/lib/toast";
import { DESA_INFO, YEARS, MONTHS } from "@/lib/constants";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { catatLogAman } from "@/components/features/settings/logAktivitas";
import DialogKeluar from "@/components/features/auth/DialogKeluar";
import { maskEmail } from "@/lib/masking";

interface HeaderProps {
  title: string;
}

function initials(name: string) {
  return name.trim().toUpperCase().split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
}

function avatarGradClass(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return `avatar-grad avatar-g${h % 4}`;
}

function greeting() {
  const h = new Date().getHours();
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}

export default function Header({ title }: HeaderProps) {
  const {
    darkMode, toggleDarkMode, settings, isOnline,
    showConfirm, userRole,
    activeBulan, activeTahun, setActiveBulanTahun,
  } = useAppStore();

  const [showPicker, setShowPicker] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const orgName = settings.namaOrganisasi || DESA_INFO.nama;

  const handleLockToggle = () => {
    const willLock = !settings.globalLock;
    showConfirm(
      willLock ? "Kunci Aplikasi?" : "Buka Kunci Aplikasi?",
      willLock
        ? "Semua pengguna tidak bisa mengubah data selama aplikasi dikunci."
        : "Semua pengguna bisa kembali mengubah data.",
      async () => {
        try {
          await updateDoc(doc(db, "settings", "main"), { globalLock: willLock });
          void catatLogAman(willLock ? "global_lock" : "global_unlock", willLock ? "Aplikasi dikunci" : "Kunci aplikasi dibuka", userRole);
          toast.success(willLock ? "Aplikasi berhasil dikunci." : "Kunci dibuka.");
        } catch {
          toast.error("Gagal mengubah status kunci.");
        }
      }
    );
  };

  // v1.8.1 (P3b): SATU alur Keluar bersama Pengaturan — dialog mandiri (log + pilihan "lupakan akun" di dalamnya).
  const [showKeluar, setShowKeluar] = useState(false);
  const handleLogout = () => {
    setShowUserMenu(false);
    setShowKeluar(true);
  };

  const roleLabel = userRole?.role === "admin" ? "Admin" : userRole?.role === "penagih" ? "Penagih" : "Warga";
  const roleColor = userRole?.role === "admin" ? "var(--color-primary)" : userRole?.role === "penagih" ? "var(--color-lunas)" : "var(--color-tunggakan)";
  const roleBg = userRole?.role === "admin" ? "rgba(11,79,163,0.12)" : userRole?.role === "penagih" ? "rgba(18,185,129,0.12)" : "rgba(245,158,11,0.12)";

  return (
    <header style={{
      background: "var(--color-bg)",
      padding: "env(safe-area-inset-top, 12px) 16px 4px",
      position: "sticky", top: 0, zIndex: 40,
    }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, paddingBottom: 12 }}>
        <div className="flex-min">
          <div style={{ fontSize: 12, color: "var(--color-txt2)" }}>{greeting()}{userRole?.nama ? `, ${userRole.nama.split(" ")[0]}` : ""}</div>
          <div style={{ fontSize: 19, fontWeight: 800, color: "var(--color-txt)", letterSpacing: "-0.3px", marginTop: 1 }}>{title}</div>
          <div style={{ fontSize: 11, color: "var(--color-txt3)", fontWeight: 500, marginTop: 1 }}>{orgName}</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
          {/* Periode picker */}
          <div style={{ position: "relative" }}>
            <button onClick={() => setShowPicker(!showPicker)} style={{
              display: "flex", alignItems: "center", gap: 5, padding: "8px 12px", borderRadius: 20,
              border: "none", background: "var(--color-card)", boxShadow: "var(--shadow-card)",
              color: "var(--color-txt)", fontSize: 13, fontWeight: 700, cursor: "pointer",
            }}>
              <span>{MONTHS[activeBulan - 1].slice(0, 3)} {activeTahun}</span>
              <ChevronDown size={13} style={{ color: "var(--color-txt3)" }} />
            </button>

            {showPicker && (
              <>
                <div style={{ position: "fixed", inset: 0, zIndex: 100 }} onClick={() => setShowPicker(false)} />
                <div style={{
                  position: "absolute", right: 0, top: "calc(100% + 8px)",
                  background: "var(--color-card)", border: "1px solid var(--color-border)",
                  borderRadius: 20, zIndex: 101, boxShadow: "0 20px 44px -12px rgba(8,26,58,.28)",
                  padding: 12, minWidth: 216,
                }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--color-txt2)", padding: "2px 6px 10px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                    Pilih Periode
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 6, marginBottom: 10 }}>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((bln) => (
                      <button key={bln} onClick={() => { setActiveBulanTahun(bln, activeTahun); setShowPicker(false); }}
                        style={{
                          padding: "8px 2px", minHeight: 38, borderRadius: 12, fontSize: 13, fontWeight: 700,
                          border: "none", cursor: "pointer",
                          background: bln === activeBulan ? "var(--gradient-fab)" : "var(--color-bg)",
                          color: bln === activeBulan ? "white" : "var(--color-txt2)",
                        }}>
                        {MONTHS[bln - 1].slice(0, 3)}
                      </button>
                    ))}
                  </div>
                  <div style={{ borderTop: "1px solid var(--color-border)", paddingTop: 8, display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {YEARS.map((yr) => (
                      <button key={yr} onClick={() => { setActiveBulanTahun(activeBulan, yr); setShowPicker(false); }}
                        style={{
                          flex: 1, minWidth: 48, padding: "8px 4px", borderRadius: 12,
                          fontSize: 13, fontWeight: 700, border: "none", cursor: "pointer",
                          background: yr === activeTahun ? "var(--gradient-fab)" : "var(--color-bg)",
                          color: yr === activeTahun ? "white" : "var(--color-txt2)",
                        }}>
                        {yr}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Avatar — pintu masuk ke status online, kunci, gelap-terang, keluar */}
          {userRole && (
            <div style={{ position: "relative" }}>
              <button
                onClick={() => setShowUserMenu((v) => !v)}
                aria-label="Menu akun pengguna"
                className={avatarGradClass(userRole.email || userRole.nama)}
                style={{ width: 40, height: 40, fontSize: 13, border: "none", cursor: "pointer" }}
              >
                {initials(userRole.nama || "?")}
              </button>

              {showUserMenu && (
                <>
                  <div style={{ position: "fixed", inset: 0, zIndex: 100 }} onClick={() => setShowUserMenu(false)} />
                  <div style={{
                    position: "absolute", right: 0, top: "calc(100% + 8px)",
                    background: "var(--color-card)", border: "1px solid var(--color-border)",
                    borderRadius: 20, zIndex: 101, boxShadow: "0 20px 44px -12px rgba(8,26,58,.28)",
                    padding: 12, minWidth: 240,
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "4px 4px 12px", borderBottom: "1px solid var(--color-border)", marginBottom: 6 }}>
                      <div className={avatarGradClass(userRole.email || userRole.nama)} style={{ width: 40, height: 40, fontSize: 13 }}>
                        {initials(userRole.nama || "?")}
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--color-txt)" }}>{userRole.nama}</div>
                        <div style={{ fontSize: 12, color: "var(--color-txt3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {userRole.role === "viewer" ? "Akun Warga (hanya lihat)" : maskEmail(userRole.email)}
                        </div>
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 20, background: roleBg, color: roleColor, whiteSpace: "nowrap" }}>
                        {roleLabel}
                      </span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 4px", color: isOnline ? "var(--color-lunas)" : "var(--color-belum)" }}>
                      {isOnline ? <Wifi size={17} /> : <WifiOff size={17} />}
                      <span style={{ fontSize: 13, fontWeight: 600, flex: 1 }}>Status koneksi</span>
                      <span style={{ fontSize: 12, fontWeight: 700 }}>{isOnline ? "Online" : "Offline"}</span>
                    </div>

                    {userRole.role === "admin" && (
                      <button onClick={handleLockToggle} style={{
                        width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "9px 4px",
                        background: "none", border: "none", cursor: "pointer", textAlign: "left",
                        color: settings.globalLock ? "var(--color-belum)" : "var(--color-txt2)",
                      }}>
                        {settings.globalLock ? <Lock size={17} /> : <Unlock size={17} />}
                        <span style={{ fontSize: 13, fontWeight: 600, flex: 1 }}>Kunci aplikasi</span>
                        <span style={{ fontSize: 12, fontWeight: 700 }}>{settings.globalLock ? "Terkunci" : "Terbuka"}</span>
                      </button>
                    )}

                    <button onClick={toggleDarkMode} style={{
                      width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "9px 4px",
                      background: "none", border: "none", cursor: "pointer", textAlign: "left", color: "var(--color-txt2)",
                    }}>
                      {darkMode ? <Sun size={17} /> : <Moon size={17} />}
                      <span style={{ fontSize: 13, fontWeight: 600, flex: 1 }}>Mode gelap</span>
                      <span style={{ fontSize: 12, fontWeight: 700 }}>{darkMode ? "Aktif" : "Nonaktif"}</span>
                    </button>

                    <div style={{ borderTop: "1px solid var(--color-border)", marginTop: 4, paddingTop: 4 }}>
                      <button onClick={handleLogout} style={{
                        width: "100%", padding: "10px 4px", borderRadius: 8, border: "none",
                        background: "none", cursor: "pointer", textAlign: "left",
                        fontSize: 13, fontWeight: 700, color: "var(--color-belum)",
                        display: "flex", alignItems: "center", gap: 10,
                      }}>
                        <LogOut size={16} /> Keluar
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
      {showKeluar && <DialogKeluar onClose={() => setShowKeluar(false)} />}
    </header>
  );
}
