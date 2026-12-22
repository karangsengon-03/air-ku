"use client";
// v1.8.1 Tahap 5 (P3b) — SATU alur Keluar untuk Header dan Pengaturan (sebelumnya dua alur berbeda: teks, gaya,
// dan log berbeda). Komponen mandiri yang dirender lokal oleh pemanggilnya (showConfirm/useAppStore TIDAK diubah;
// showConfirm tak punya pilihan tambahan). Tampilan meniru Confirm.tsx (bottom-sheet) + satu kotak centang.
//
// Urutan saat dikonfirmasi: (1) bila dicentang: hapus HANYA dua kunci akun tersimpan — SEBELUM signOut, agar halaman
// Login yang muncul sesudahnya tidak sempat menampilkan akun yang baru dilupakan; (2) log "logout" (batas waktu 1500 ms)
// lalu signOut SELALU dipanggil (P2). Akun tersimpan yang tidak dilupakan tidak disentuh sama sekali.

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAppStore } from "@/store/useAppStore";
import ModalPortal from "@/components/ui/ModalPortal";
import { catatLogAman } from "@/components/features/settings/logAktivitas";
import { jalankanKeluar } from "./keluar";
import { adaAkunTersimpan, lupakanAkunTersimpan } from "./akunTersimpan";

export const JUDUL_KELUAR = "Keluar dari Aplikasi";
export const LABEL_LUPAKAN = "Lupakan akun tersimpan di perangkat ini juga";

/** Pesan dialog (murni, agar teksnya bisa diuji). */
export function pesanKeluar(email: string, akunAda: boolean, lupakan: boolean): string {
  const dasar = `Yakin ingin keluar dari akun ${email}?`;
  if (!akunAda) return dasar;
  return lupakan
    ? `${dasar}\nEmail dan kata sandi tersimpan akan dihapus dari perangkat ini. Pastikan Anda masih ingat kata sandinya.`
    : `${dasar}\nEmail dan kata sandi tetap tersimpan di perangkat ini.`;
}

export default function DialogKeluar({ onClose }: { onClose: () => void }) {
  const { userRole } = useAppStore();
  const email = userRole?.email || "";
  // Dibaca SEKALI saat dialog dibuka (komponen hanya dipasang saat dibuka, jadi tak ada render server).
  const [akunAda] = useState(() => adaAkunTersimpan());
  const [lupakan, setLupakan] = useState(false);

  const lanjutkan = () => {
    onClose(); // sama seperti Confirm: dialog tertutup segera, aksi berjalan sesudahnya
    void (async () => {
      try {
        if (akunAda && lupakan) lupakanAkunTersimpan();
        await jalankanKeluar({
          catatLog: () => (userRole?.email ? catatLogAman("logout", `Logout: ${userRole.email}`, userRole) : undefined),
          signOut: () => signOut(auth),
        });
      } catch (e) {
        console.error(e);
      }
    })();
  };

  return (
    <ModalPortal>
      <div className="bottom-sheet" style={{ zIndex: 9000 }}>
        <div
          className="bottom-sheet-content"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="keluar-title"
          aria-describedby="keluar-message"
          style={{ padding: "10px 18px calc(26px + env(safe-area-inset-bottom, 0px))" }}
        >
          <div aria-hidden="true" style={{ width: 40, height: 5, borderRadius: 3, background: "var(--color-border)", margin: "0 auto 14px" }} />
          <div style={{ textAlign: "center", padding: "6px 2px 0" }}>
            <div style={{
              width: 58, height: 58, borderRadius: 22, display: "grid", placeItems: "center",
              margin: "4px auto 12px", background: "var(--tint-danger)", color: "var(--color-belum)",
            }}>
              <AlertTriangle size={26} aria-hidden="true" />
            </div>
            <h3 id="keluar-title" style={{ margin: 0, fontSize: "var(--fs-lg)", fontWeight: 800, letterSpacing: "-0.4px", color: "var(--color-txt)" }}>
              {JUDUL_KELUAR}
            </h3>
            <p id="keluar-message" style={{ margin: "8px 0 18px", fontSize: "var(--fs-sm)", color: "var(--color-txt2)", lineHeight: 1.55, whiteSpace: "pre-line" }}>
              {pesanKeluar(email, akunAda, lupakan)}
            </p>
          </div>
          {akunAda && (
            <label style={{
              display: "flex", alignItems: "center", gap: 10, minHeight: 44, margin: "-6px 0 14px",
              fontSize: "var(--fs-sm)", fontWeight: 600, color: "var(--color-txt)", cursor: "pointer",
            }}>
              <input
                type="checkbox"
                checked={lupakan}
                onChange={(e) => setLupakan(e.target.checked)}
                style={{ width: 20, height: 20, flexShrink: 0, accentColor: "var(--color-primary)" }}
              />
              {LABEL_LUPAKAN}
            </label>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <button onClick={onClose} className="btn-secondary" style={{ height: 52 }}>
              Batal
            </button>
            <button onClick={lanjutkan} className="btn-primary btn-danger" style={{ height: 52 }}>
              Ya, Lanjutkan
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
