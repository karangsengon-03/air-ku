"use client";
import { createContext, useContext } from "react";
import { ChevronLeft } from "lucide-react";

// Tombol kembali sub-halaman disediakan SettingsView lewat state lokal (tanpa rute baru,
// tanpa mengubah riwayat browser). Tiap *Section tetap dipakai dengan props yang sama.
export const SettingsBackContext = createContext<(() => void) | null>(null);

interface SettingsSectionProps {
  title: string;
  children: React.ReactNode;
}

// Pembungkus sub-halaman Pengaturan: bilah atas (kembali + judul) lalu isi bagian.
export default function SettingsSection({ title, children }: SettingsSectionProps) {
  const onBack = useContext(SettingsBackContext);
  return (
    <section aria-label={title} className="col-12">
      <div className="set-top">
        {onBack && (
          <button type="button" className="form-page-back" onClick={onBack} aria-label="Kembali ke menu Pengaturan">
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
        )}
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  );
}
