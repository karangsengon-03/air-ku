"use client";
import { useEffect, useState } from "react";
import {
  Settings, ChevronRight, Banknote, MapPin, Hash, Building2, UserCog, Database, Info,
  type LucideIcon,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { formatRp, formatNomorSambungan } from "@/lib/helpers";
import { APP_VERSION } from "@/lib/constants";
import Avatar from "@/components/ui/Avatar";
import TarifSection from "./TarifSection";
import DusunRTSection from "./DusunRTSection";
import RolePill from "./RolePill";
import { SettingsBackContext } from "./SettingsSection";
import {
  InfoOrganisasiSection,
  AccountsSection,
  BackupSection,
  InfoAppSection,
  LogoutSection,
  AlokasiNomorSection,
} from "./SettingsSections";

type SetKey = "tarif" | "alokasi" | "dusun" | "org" | "akun" | "backup" | "about";
type Tone = "" | "t-green" | "t-amber" | "t-slate";

interface MenuRowProps {
  icon: LucideIcon;
  tone?: Tone;
  title: string;
  summary: string;
  onOpen: () => void;
}

// Satu baris menu: chip ikon + judul + ringkasan satu baris + panah. Hanya tampilan.
function MenuRow({ icon: Icon, tone = "", title, summary, onOpen }: MenuRowProps) {
  return (
    <button type="button" className="list-row" onClick={onOpen}>
      <span className={`set-chip ${tone}`}><Icon size={17} aria-hidden="true" /></span>
      <span className="set-txt ell"><b>{title}</b><small>{summary}</small></span>
      <ChevronRight size={16} className="set-chev" aria-hidden="true" />
    </button>
  );
}

export default function SettingsView() {
  const { settings, userRole, showConfirm } = useAppStore();
  const isAdmin = userRole?.role === "admin";
  // Sub-halaman lewat state lokal: tanpa rute baru dan tanpa memalsukan riwayat browser.
  const [active, setActive] = useState<SetKey | null>(null);

  useEffect(() => {
    // Satu-satunya area scroll adalah #app-main: mulai dari atas saat pindah menu <-> sub-halaman.
    document.getElementById("app-main")?.scrollTo({ top: 0 });
  }, [active]);

  if (!isAdmin) {
    return (
      <div style={{ padding: "40px 16px", textAlign: "center" }}>
        <Settings size={40} style={{ color: "var(--color-txt3)", margin: "0 auto 12px" }} />
        <p style={{ color: "var(--color-txt3)" }}>Hanya admin yang dapat mengakses pengaturan.</p>
      </div>
    );
  }

  if (active) {
    return (
      <SettingsBackContext.Provider value={() => setActive(null)}>
        <div key={active} className="animate-fade-in-up">
          {active === "tarif" && <TarifSection settings={settings} userRole={userRole} showConfirm={showConfirm} />}
          {active === "alokasi" && <AlokasiNomorSection showConfirm={showConfirm} />}
          {active === "dusun" && <DusunRTSection settings={settings} showConfirm={showConfirm} />}
          {active === "org" && <InfoOrganisasiSection settings={settings} />}
          {active === "akun" && <AccountsSection />}
          {active === "backup" && <BackupSection showConfirm={showConfirm} />}
          {active === "about" && <InfoAppSection />}
        </div>
      </SettingsBackContext.Provider>
    );
  }

  // Ringkasan satu baris di menu: hanya dihitung dari `settings` yang sudah ada (tanpa query baru).
  const jumlahBlok = settings.blokTarif && settings.blokTarif.length > 0 ? settings.blokTarif.length : 2;
  const dusunList = settings.dusunList || [];
  const rtPerDusun = settings.rtPerDusun || {};
  const jumlahRT = dusunList.reduce((n, d) => n + (rtPerDusun[d] || []).length, 0);
  const nomorAkhir = settings.nomorSambunganAkhir ?? 100;
  const namaOrg = settings.namaOrganisasi || "-";

  return (
    <div className="col-12 animate-fade-in-up">
      <div className="card card-pad" style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Avatar name={userRole?.nama || "?"} seed={userRole?.email || userRole?.nama} size={46} />
        <span className="set-txt ell">
          <b style={{ fontSize: "var(--fs-md)" }}>{userRole?.nama}</b>
          <small>{namaOrg}</small>
        </span>
        {userRole && <RolePill role={userRole.role} />}
      </div>

      <div className="set-grp">Tagihan</div>
      <div className="card">
        <MenuRow icon={Banknote} title="Tarif dan blok" summary={`Abonemen ${formatRp(settings.abonemen)} · ${jumlahBlok} blok`} onOpen={() => setActive("tarif")} />
        <MenuRow icon={Hash} tone="t-green" title="Alokasi nomor sambungan" summary={`001 – ${formatNomorSambungan(nomorAkhir, nomorAkhir)}`} onOpen={() => setActive("alokasi")} />
      </div>

      <div className="set-grp">Wilayah dan organisasi</div>
      <div className="card">
        <MenuRow icon={MapPin} tone="t-green" title="Dusun dan RT" summary={`${dusunList.length} dusun · ${jumlahRT} RT`} onOpen={() => setActive("dusun")} />
        <MenuRow icon={Building2} tone="t-amber" title="Info organisasi" summary={namaOrg} onOpen={() => setActive("org")} />
        <MenuRow icon={UserCog} tone="t-amber" title="Akun pengguna" summary="Daftar akun dan peran" onOpen={() => setActive("akun")} />
        <MenuRow icon={Database} tone="t-amber" title="Backup dan restore" summary="Export dan import data" onOpen={() => setActive("backup")} />
      </div>

      <div className="set-grp">Aplikasi</div>
      <div className="card">
        <MenuRow icon={Info} tone="t-slate" title="Tentang aplikasi" summary={`Versi ${APP_VERSION}`} onOpen={() => setActive("about")} />
        <LogoutSection />
      </div>
    </div>
  );
}
