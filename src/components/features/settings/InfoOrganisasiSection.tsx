"use client";
// #16c — Dipecah dari SettingsSections.tsx
import { PESAN_TERKUNCI } from "@/lib/constants";
import { useState, useEffect } from "react";
import { Save, Edit2 } from "lucide-react";
import { updateSettings } from "@/lib/db";
import { AppSettings } from "@/types";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "@/lib/toast";
import SettingsSection from "./SettingsSection";
import { bandingInfoOrganisasi, catatLogAman, detailInfoOrganisasi } from "./logAktivitas";

export default function InfoOrganisasiSection({ settings }: { settings: AppSettings }) {
  const { userRole } = useAppStore();
  const [editing, setEditing] = useState(false);
  const [namaOrg, setNamaOrg] = useState(settings.namaOrganisasi);
  const [desa, setDesa] = useState(settings.desa);
  const [kecamatan, setKecamatan] = useState(settings.kecamatan);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNamaOrg(settings.namaOrganisasi);
      setDesa(settings.desa);
      setKecamatan(settings.kecamatan);
    }
  }, [settings, editing]);

  const handleSave = async () => {
    if (settings.globalLock) { toast.error(PESAN_TERKUNCI); return; }
    setSaving(true);
    try {
      const baru = { namaOrganisasi: namaOrg.trim(), desa: desa.trim(), kecamatan: kecamatan.trim() };
      await updateSettings(baru);
      // v1.8.0 poin 8: catat NAMA field yang berubah saja (tanpa isinya); tidak ada perubahan → tidak dicatat.
      const berubah = bandingInfoOrganisasi(settings, baru);
      if (berubah.length > 0) void catatLogAman("ubah_info_organisasi", detailInfoOrganisasi(berubah), userRole);
      toast.success("Info organisasi tersimpan");
      setEditing(false);
    } catch { toast.error("Gagal menyimpan"); }
    finally { setSaving(false); }
  };

  return (
    <SettingsSection title="Info organisasi">
      {editing ? (
        <>
          <div className="card card-pad col-12">
            {[
              { id: "org-nama", label: "Nama Organisasi", val: namaOrg, set: setNamaOrg, placeholder: "cth: PAM Desa Karang Sengon" },
              { id: "org-desa", label: "Nama Desa", val: desa, set: setDesa, placeholder: "cth: Karang Sengon" },
              { id: "org-kec", label: "Kecamatan", val: kecamatan, set: setKecamatan, placeholder: "cth: Klabang" },
            ].map((f) => (
              <div key={f.label} className="fld">
                <label className="fld-label" htmlFor={f.id}>{f.label}</label>
                <input id={f.id} className="input-field" value={f.val} onChange={(e) => f.set(e.target.value)} placeholder={f.placeholder} />
              </div>
            ))}
          </div>
          <div className="row-10">
            <button className="btn-secondary" style={{ flex: 1 }} onClick={() => setEditing(false)} disabled={saving}>Batal</button>
            <button className="btn-primary" style={{ flex: 2 }} onClick={handleSave} disabled={saving}>
              <Save size={16} aria-hidden="true" />
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="card">
            {[
              { label: "Nama Organisasi", val: settings.namaOrganisasi || "-" },
              { label: "Desa", val: settings.desa || "-" },
              { label: "Kecamatan", val: settings.kecamatan || "-" },
            ].map((item) => (
              <div key={item.label} className="list-row set-static">
                <span className="set-txt">
                  <small style={{ marginBottom: 2 }}>{item.label}</small>
                  <b style={{ fontSize: "var(--fs-md)", fontWeight: 600 }}>{item.val}</b>
                </span>
              </div>
            ))}
          </div>
          <button className="btn-secondary" onClick={() => setEditing(true)}>
            <Edit2 size={16} aria-hidden="true" /> Ubah Info
          </button>
        </>
      )}
    </SettingsSection>
  );
}
