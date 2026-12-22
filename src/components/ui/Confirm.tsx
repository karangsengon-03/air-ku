"use client";
import { AlertTriangle } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import ModalPortal from "@/components/ui/ModalPortal";

export default function Confirm() {
  const { confirm, closeConfirm } = useAppStore();
  if (!confirm.open) return null;

  const handleConfirm = () => {
    confirm.onConfirm();
    closeConfirm();
  };

  const tone = confirm.danger ? "var(--color-belum)" : "var(--color-tunggakan)";
  const toneBg = confirm.danger ? "var(--tint-danger)" : "var(--tint-warn)";

  return (
    <ModalPortal>
      {/* Bottom-sheet (pola .bottom-sheet yang sudah dipakai di app); z-index di atas semua sheet lain */}
      <div className="bottom-sheet" style={{ zIndex: 9000 }}>
        <div
          className="bottom-sheet-content"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-message"
          style={{ padding: "10px 18px calc(26px + env(safe-area-inset-bottom, 0px))" }}
        >
          <div aria-hidden="true" style={{ width: 40, height: 5, borderRadius: 3, background: "var(--color-border)", margin: "0 auto 14px" }} />
          <div style={{ textAlign: "center", padding: "6px 2px 0" }}>
            <div style={{
              width: 58, height: 58, borderRadius: 22, display: "grid", placeItems: "center",
              margin: "4px auto 12px", background: toneBg, color: tone,
            }}>
              <AlertTriangle size={26} aria-hidden="true" />
            </div>
            <h3 id="confirm-title" style={{ margin: 0, fontSize: "var(--fs-lg)", fontWeight: 800, letterSpacing: "-0.4px", color: "var(--color-txt)" }}>
              {confirm.title}
            </h3>
            {/* Pesan memuat \n (mis. "Pelanggan: …\nTagihan: …") — pre-line agar baris tidak menyatu */}
            <p id="confirm-message" style={{ margin: "8px 0 18px", fontSize: "var(--fs-sm)", color: "var(--color-txt2)", lineHeight: 1.55, whiteSpace: "pre-line" }}>
              {confirm.message}
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <button onClick={closeConfirm} className="btn-secondary" style={{ height: 52 }}>
              Batal
            </button>
            <button
              onClick={handleConfirm}
              className={`btn-primary${confirm.danger ? " btn-danger" : ""}`}
              style={{ height: 52 }}
            >
              Ya, Lanjutkan
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
