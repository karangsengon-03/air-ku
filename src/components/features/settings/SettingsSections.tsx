"use client";
/**
 * SettingsSections.tsx — Sections tersisa setelah #16c refactor:
 *   AccountsSection, BackupSection, InfoAppSection, LogoutSection
 * InfoOrganisasiSection → InfoOrganisasiSection.tsx
 */
import { hariIniLokal } from "@/lib/helpers";
import { PESAN_TERKUNCI } from "@/lib/constants";
import { useState, useEffect, useRef } from "react";
import { UserCog, Download, Upload, LogOut, Hash } from "lucide-react";
import Image from "next/image";
import { useAppStore } from "@/store/useAppStore";
import { getRoles, exportBackup, importBackup, BackupData, updateSettings } from "@/lib/db";
import { formatTanggal, formatNomorSambungan } from "@/lib/helpers";
import { maskEmail } from "@/lib/masking";
import { APP_NAME, APP_VERSION } from "@/lib/constants";
import { UserRole } from "@/types";
import { toast } from "@/lib/toast";
import Avatar from "@/components/ui/Avatar";
import Banner from "@/components/ui/Banner";
import EmptyState from "@/components/ui/EmptyState";
import SettingsSection from "./SettingsSection";
import RolePill from "./RolePill";
import { catatLogAman, detailBackup, ringkasBackup } from "./logAktivitas";
import DialogKeluar from "@/components/features/auth/DialogKeluar";

// Re-export dari file baru agar import lama (SettingsView) tetap valid
export { default as InfoOrganisasiSection } from "./InfoOrganisasiSection";

// ── AccountsSection ───────────────────────────────────────────────────────────

export function AccountsSection() {
  const { userRole } = useAppStore();
  const [accounts, setAccounts] = useState<UserRole[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getRoles().then(setAccounts).catch(console.error).finally(() => setLoading(false));
  }, []);

  return (
    <SettingsSection title="Akun pengguna">
      {loading ? (
        <p style={{ margin: 0, fontSize: "var(--fs-sm)", color: "var(--color-txt2)" }}>Memuat...</p>
      ) : accounts.length === 0 ? (
        <div className="card">
          <EmptyState icon={<UserCog size={24} aria-hidden="true" />} title="Belum ada akun terdaftar." />
        </div>
      ) : (
        <div className="card">
          {accounts.map((a) => {
            const kamu = a.email === userRole?.email;
            return (
              <div key={a.email} className="list-row set-static" style={kamu ? { boxShadow: "inset 3px 0 0 var(--color-primary)" } : undefined}>
                <Avatar name={a.nama || a.email} seed={a.email} size={42} />
                <span className="set-txt">
                  <b>
                    {a.nama || maskEmail(a.email)}
                    {kamu && <span className="set-tag" style={{ marginLeft: 6 }}>KAMU</span>}
                  </b>
                  {a.nama && <small>{maskEmail(a.email)}</small>}
                  <small>Bergabung: {formatTanggal(a.createdAt)}</small>
                </span>
                <RolePill role={a.role} />
              </div>
            );
          })}
        </div>
      )}
      <Banner tone="info">Untuk tambah/hapus akun, hubungi pengembang atau edit langsung di Firebase Console.</Banner>
    </SettingsSection>
  );
}

// ── BackupSection ─────────────────────────────────────────────────────────────

export function BackupSection({ showConfirm }: {
  showConfirm: (title: string, msg: string, onConfirm: () => void, destructive?: boolean) => void;
}) {
  const { userRole, settings } = useAppStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);

  const handleExport = async () => {
    setExportLoading(true);
    try {
      const data = await exportBackup();
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const tanggal = hariIniLokal(); // YYYY-MM-DD menurut jam perangkat
      a.href = url;
      a.download = `airku-backup-${tanggal}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      // v1.8.0 poin 8: catat HANYA jumlah dokumen per koleksi (bukan isi backup); kegagalan log tidak menggagalkan export.
      void catatLogAman("export_backup", detailBackup("export", ringkasBackup(data)), userRole);
      toast.success("Backup berhasil diunduh.");
    } catch { toast.error("Gagal membuat backup"); }
    finally { setExportLoading(false); }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Impor menulis banyak data — ditolak saat aplikasi dikunci.
    if (settings?.globalLock) { e.target.value = ""; toast.error(PESAN_TERKUNCI); return; }
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const data = JSON.parse(ev.target?.result as string) as BackupData;
        if (!data.version || !Array.isArray(data.members) || !Array.isArray(data.tagihan)) { toast.error("File backup tidak valid"); return; }
        // Hitungan memakai Array.isArray (koleksi opsional yang hilang = 0); angkanya sama dengan sebelumnya untuk berkas lengkap.
        const ringkas = ringkasBackup(data);
        const totalDocs = ringkas.pelanggan + ringkas.tagihan + ringkas.pengeluaran;
        showConfirm(
          "Konfirmasi Import Backup",
          `Import ${totalDocs} dokumen?\nData yang sudah ada akan ditimpa jika ID sama.`,
          async () => {
            setImportLoading(true);
            try {
              const hasil = await importBackup(data);
              // v1.8.0 poin 8: catat HANYA jumlah dokumen per koleksi (bukan isi backup); kegagalan log tidak menggagalkan import.
              void catatLogAman("import_backup", detailBackup("import", ringkasBackup(data)), userRole);
              const dilewati = hasil?.tagihanDilewati ?? 0;
              toast.success(dilewati > 0
                ? `Import selesai — ${totalDocs - dilewati} dokumen dipulihkan, ${dilewati} tagihan ganda/tidak sah dilewati`
                : `Import selesai — ${totalDocs} dokumen dipulihkan`);
            }
            catch (err) {
              // v1.8.1 (P1): berkas salah bentuk → pesan jelas dari importBackup (0 penulisan). Galat lain (mis. jaringan
              // di tengah jalan) → impor mungkin sebagian; aman diulang karena penulisan menimpa menurut ID.
              if ((err as { code?: string } | null)?.code === "backup-tidak-valid") toast.error((err as Error).message);
              else toast.error("Gagal mengimpor backup. Sebagian data mungkin sudah masuk — aman diulang: data dengan ID sama hanya ditimpa, tidak digandakan.");
            }
            finally { setImportLoading(false); }
          }
        );
      } catch { toast.error("File tidak dapat dibaca. Pastikan file backup yang benar."); }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <SettingsSection title="Backup dan restore">
      <Banner tone="warn">Import backup akan menimpa data yang memiliki ID sama.</Banner>
      <div className="card card-pad col-12">
        <span className="set-txt">
          <b style={{ fontSize: "var(--fs-md)" }}>Cadangkan data</b>
          <small>Simpan pelanggan, tagihan, operasional, riwayat tarif, log aktivitas, dan pengaturan sebagai satu berkas JSON.</small>
        </span>
        <button className="btn-primary" onClick={handleExport} disabled={exportLoading}>
          <Download size={18} aria-hidden="true" />
          {exportLoading ? "Mengekspor..." : "Export Backup"}
        </button>
      </div>
      <div className="card card-pad col-12">
        <span className="set-txt">
          <b style={{ fontSize: "var(--fs-md)" }}>Pulihkan data</b>
          <small>Pilih berkas backup (.json) untuk memulihkan data.</small>
        </span>
        <button className="btn-secondary" onClick={() => fileRef.current?.click()} disabled={importLoading}>
          <Upload size={18} aria-hidden="true" />
          {importLoading ? "Mengimpor..." : "Import Backup"}
        </button>
        <input ref={fileRef} type="file" accept=".json" style={{ display: "none" }} onChange={handleImport} aria-label="Pilih berkas backup" />
      </div>
      <p style={{ margin: 0, padding: "0 4px", fontSize: "var(--fs-sm)", color: "var(--color-txt2)" }}>
        File backup tersimpan sebagai JSON. Simpan di tempat aman.
      </p>
    </SettingsSection>
  );
}

// ── InfoAppSection ────────────────────────────────────────────────────────────

export function InfoAppSection() {
  return (
    <SettingsSection title="Tentang aplikasi">
      <div className="card" style={{ padding: "24px 20px", textAlign: "center" }}>
        <Image className="set-appmark" src="/icons/icon-192.png" alt="" width={72} height={72} />
        <b style={{ display: "block", fontSize: "var(--fs-lg)", color: "var(--color-txt)" }}>{APP_NAME}</b>
        <small style={{ fontSize: "var(--fs-sm)", color: "var(--color-txt2)" }}>Versi {APP_VERSION}</small>
      </div>
      <div className="card">
        {[
          { label: "Platform", val: "Progressive Web App (PWA)" },
          { label: "Database", val: "Firebase Firestore" },
        ].map((item, i) => (
          <div key={item.label} className="kv" style={{ padding: "13px 16px", borderTop: i > 0 ? "1px solid var(--color-border)" : undefined }}>
            <span>{item.label}</span>
            <b>{item.val}</b>
          </div>
        ))}
      </div>
    </SettingsSection>
  );
}

// ── LogoutSection ─────────────────────────────────────────────────────────────

export function AlokasiNomorSection({ showConfirm }: { showConfirm: (title: string, msg: string, fn: () => void, danger?: boolean) => void }) {
  const { settings, members, userRole } = useAppStore();
  const nomorAkhirCurrent = settings.nomorSambunganAkhir ?? 100;
  const [inputAkhir, setInputAkhir] = useState(String(nomorAkhirCurrent));
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setInputAkhir(String(nomorAkhirCurrent));
    }
  }, [nomorAkhirCurrent, editing]);

  const nomorTerpakai = members.map((m) => m.nomorSambungan);
  const nomorAktifTerbesar = nomorTerpakai.reduce((max, n) => {
    const num = parseInt(n.replace(/\D/g, "")) || 0;
    return Math.max(max, num);
  }, 0);

  const handleSave = () => {
    if (settings.globalLock) { toast.error(PESAN_TERKUNCI); return; }
    const val = parseInt(inputAkhir);
    if (isNaN(val) || val < 1) { toast.error("Masukkan angka yang valid"); return; }
    if (val < nomorAktifTerbesar) {
      toast.error(`Tidak bisa dikurangi — nomor ${formatNomorSambungan(nomorAktifTerbesar, val)} sudah terpakai. Nilai minimal: ${nomorAktifTerbesar}`);
      return;
    }
    showConfirm(
      "Ubah Alokasi Nomor",
      `Alokasi nomor sambungan akan diubah menjadi 001–${formatNomorSambungan(val, val)}.\nData pelanggan yang sudah ada tidak terpengaruh.`,
      async () => {
        setSaving(true);
        try {
          await updateSettings({ nomorSambunganAkhir: val });
          void catatLogAman("ubah_alokasi_nomor",
            `Alokasi nomor sambungan diubah: 001–${formatNomorSambungan(val, val)}`,
            userRole);
          toast.success(`Alokasi nomor diperbarui: 001–${formatNomorSambungan(val, val)}`);
          setEditing(false);
        } catch { toast.error("Gagal menyimpan"); }
        finally { setSaving(false); }
      }
    );
  };

  return (
    <SettingsSection title="Alokasi nomor sambungan">
      {/* Info saat ini */}
      <div className="card card-pad">
        <div className="kv">
          <span>Range aktif</span>
          <b className="mono">001 – {formatNomorSambungan(nomorAkhirCurrent, nomorAkhirCurrent)}</b>
        </div>
        <div className="kv">
          <span>Total slot</span>
          <b className="mono">{nomorAkhirCurrent} nomor</b>
        </div>
        <div className="kv">
          <span>Sudah terpakai</span>
          <b className="mono" style={{ color: "var(--color-primary-text)" }}>{nomorTerpakai.length} nomor</b>
        </div>
      </div>

      {editing ? (
        <>
          <div className="card card-pad">
            <div className="fld">
              <label className="fld-label" htmlFor="alokasi-akhir">Nomor Akhir</label>
              <input
                id="alokasi-akhir"
                className="input-field input-num mono"
                type="number"
                inputMode="numeric"
                value={inputAkhir}
                min={nomorAktifTerbesar}
                onChange={(e) => setInputAkhir(e.target.value)}
                placeholder={`Min: ${nomorAktifTerbesar}`}
              />
              <p style={{ margin: 0, fontSize: "var(--fs-sm)", color: "var(--color-txt2)", lineHeight: 1.5 }}>
                Nomor terbesar yang sudah terpakai: <span className="mono" style={{ fontWeight: 700 }}>
                  {nomorAktifTerbesar > 0 ? formatNomorSambungan(nomorAktifTerbesar, parseInt(inputAkhir) || nomorAkhirCurrent) : "—"}
                </span>. Nilai minimal harus ≥ {nomorAktifTerbesar || 1}.
              </p>
            </div>
          </div>
          <div className="row-10">
            <button className="btn-secondary" style={{ flex: 1 }}
              onClick={() => setEditing(false)} disabled={saving}>Batal</button>
            <button className="btn-primary" style={{ flex: 2 }}
              onClick={handleSave} disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan Alokasi"}
            </button>
          </div>
        </>
      ) : (
        <>
          <p style={{ margin: 0, padding: "0 4px", fontSize: "var(--fs-sm)", color: "var(--color-txt2)", lineHeight: 1.5 }}>
            Menentukan format penomoran (contoh: 100 → 001–100) dan batas atas alokasi nomor sambungan.
          </p>
          <button className="btn-secondary" onClick={() => setEditing(true)}>
            <Hash size={16} aria-hidden="true" /> Ubah Alokasi Nomor
          </button>
        </>
      )}
    </SettingsSection>
  );
}

// v1.8.1 (P3b): Keluar memakai dialog bersama (DialogKeluar) yang SAMA dengan Header.
export function LogoutSection() {
  const [buka, setBuka] = useState(false);
  return (
    <>
      <button type="button" className="list-row set-danger" onClick={() => setBuka(true)}>
        <span className="set-chip t-red"><LogOut size={17} aria-hidden="true" /></span>
        <span className="set-txt"><b>Keluar</b></span>
      </button>
      {buka && <DialogKeluar onClose={() => setBuka(false)} />}
    </>
  );
}
